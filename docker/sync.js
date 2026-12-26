// Synchronisation entre appareils : le dépôt commun, tenu par nginx (njs).
//
// Le serveur ne fusionne rien et ne comprend pas les données : il garde, pour
// chaque clé, la valeur la plus récente et un numéro d'ordre. Les appareils
// font le reste (`app/src/services/sync.ts`).
//
// Tout s'exécute d'un trait, sans attente : avec un seul processus nginx
// (`worker_processes 1`), deux envois ne peuvent pas se croiser.
import fs from 'fs';
import hashing from 'crypto';

const DIR = '/srv/my-osm/data/';
const CODE_MS = 10 * 60 * 1000;
const PAGE_CHARS = 2000000;
// Sans I, L, O, 0 ni 1, qu'on confond en recopiant. 32 signes moins un : 31.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const sha = (text) => hashing.createHash('sha256').update(text).digest('hex');

function random(size) {
    return Array.from(crypto.getRandomValues(new Uint8Array(size)));
}

function newToken() {
    return random(32).map((b) => (b + 256).toString(16).slice(1)).join('');
}

function newCode() {
    let code = '';
    while (code.length < 8) {
        const b = random(1)[0];
        if (b < 248) code += LETTERS[b % 31];
    }
    return code;
}

// Sans volume monté, tout partirait à la mise à jour de l'image : on refuse.
function hasVolume() {
    return fs.readFileSync('/proc/self/mountinfo', 'utf8').indexOf(' ' + DIR.slice(0, -1) + ' ') !== -1;
}

function load(name, fallback) {
    let text;
    try {
        text = fs.readFileSync(DIR + name, 'utf8');
    } catch (e) {
        if (e.code === 'ENOENT') return fallback;
        throw e;
    }
    return JSON.parse(text);
}

// Écrit à côté puis renomme : une coupure ne laisse jamais un fichier à moitié.
function save(name, value) {
    fs.writeFileSync(DIR + name + '.tmp', JSON.stringify(value));
    fs.renameSync(DIR + name + '.tmp', DIR + name);
}

function addDevice(devices, name) {
    const token = newToken();
    const id = sha(token);
    devices[id] = { name: String(name || '?').slice(0, 60), added: Date.now() };
    save('devices.json', devices);
    return { token: token };
}

function erase() {
    const names = fs.readdirSync(DIR);
    names.filter((n) => n.startsWith('i-') || n === 'index.json' || n === 'codes.json').forEach((n) => fs.unlinkSync(DIR + n));
}

function exchange(body) {
    const since = Number(body.since) || 0;
    const index = load('index.json', { seq: 0, items: {} });
    const now = Date.now();
    const accepted = {};
    const gone = [];
    (body.items || []).forEach((item) => {
        const key = item[0];
        const value = item[2];
        if (typeof key !== 'string' || key.length > 400 || !/^(folder|place|visit|trip|home|work)/.test(key)) return;
        // Une horloge en avance gagnerait pour toujours : ramenée à maintenant.
        const t = Math.min(Number(item[1]) || 0, now);
        const old = index.items[key];
        if (old && t <= old[1]) return;
        const file = 'i-' + sha(key);
        if (value === null) gone.push(file);
        else save(file, value);
        index.seq += 1;
        index.items[key] = value === null ? [index.seq, t, 1] : [index.seq, t];
        accepted[key] = true;
    });
    if (Object.keys(accepted).length) save('index.json', index);
    gone.forEach((file) => {
        try {
            fs.unlinkSync(DIR + file);
        } catch (e) {
            if (e.code !== 'ENOENT') throw e;
        }
    });

    const fresh = Object.keys(index.items).filter((key) => index.items[key][0] > since);
    fresh.sort((a, b) => index.items[a][0] - index.items[b][0]);
    const items = [];
    let size = 0;
    let seq = index.seq;
    for (let i = 0; i < fresh.length; i++) {
        const key = fresh[i];
        if (accepted[key]) continue;
        const entry = index.items[key];
        const value = entry[2] ? null : load('i-' + sha(key), null);
        items.push([key, entry[1], value]);
        size += value === null ? 0 : JSON.stringify(value).length;
        if (size > PAGE_CHARS && i < fresh.length - 1) {
            seq = entry[0];
            break;
        }
    }
    return { seq: seq, more: seq < index.seq, items: items };
}

function answer(r) {
    const action = r.uri.slice('/api/sync'.length).replace('/', '');
    if (!hasVolume()) return [action === 'status' ? 200 : 503, { state: 'off' }];
    const devices = load('devices.json', {});
    const none = Object.keys(devices).length === 0;
    if (action === 'status') return [200, { state: none ? 'new' : 'ready' }];

    const body = JSON.parse(r.requestText || '{}');
    // Le premier navigateur qui l'active entre sans code ; les autres en demandent un.
    if (action === 'start') return none ? [200, addDevice(devices, body.name)] : [409, {}];
    if (action === 'pair') {
        const codes = load('codes.json', {});
        const hash = sha(String(body.code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
        if (!(codes[hash] > Date.now())) return [403, {}];
        delete codes[hash];
        save('codes.json', codes);
        return [200, addDevice(devices, body.name)];
    }

    const me = sha(String(r.headersIn['Authorization'] || '').replace('Bearer ', ''));
    if (!devices[me]) return [401, {}];
    if (action === '') return [200, exchange(body)];
    if (action === 'code') {
        const code = newCode();
        const kept = {};
        kept[sha(code)] = Date.now() + CODE_MS;
        save('codes.json', kept);
        return [200, { code: code }];
    }
    if (action === 'devices') {
        return [200, { devices: Object.keys(devices).map((id) => ({ id: id, name: devices[id].name, added: devices[id].added, me: id === me })) }];
    }
    if (action === 'remove') {
        delete devices[body.id];
        save('devices.json', devices);
        // Plus personne : la copie s'efface, sinon le prochain venu la lirait.
        if (Object.keys(devices).length === 0) erase();
        return [200, {}];
    }
    return [404, {}];
}

function handle(r) {
    let result;
    try {
        result = answer(r);
    } catch (e) {
        r.error('synchronisation : ' + e);
        result = [500, {}];
    }
    r.headersOut['Content-Type'] = 'application/json';
    r.headersOut['Cache-Control'] = 'no-store';
    r.headersOut['X-Content-Type-Options'] = 'nosniff';
    r.return(result[0], JSON.stringify(result[1]));
}

export default { handle };
