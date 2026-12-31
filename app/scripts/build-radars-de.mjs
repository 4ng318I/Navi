// Engendre `src/navigation/car/data/radarsDe.ts` : les radars fixes d'Allemagne
// relevés par OpenStreetMap (ODbL), avec la route et la localité où ils sont.
//
//   node scripts/build-radars-de.mjs [dossier de cache]
//
// Les radars viennent d'Overpass (private.coffee), par carrés de deux degrés et
// une demande à la fois : le serveur public refuse le pays entier, et souvent
// aussi les morceaux. La route et la localité viennent des tuiles d'OpenFreeMap,
// autour des radars seulement. Tout ce qui est reçu reste dans le dossier de
// cache : relancer le script reprend où il s'était arrêté. À refaire une ou deux
// fois l'an.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { VectorTile } from '@mapbox/vector-tile'
import Pbf from 'pbf'

const OUT = fileURLToPath(new URL('../src/navigation/car/data/radarsDe.ts', import.meta.url))
const CACHE = process.argv[2] ?? '/tmp/navi-radars-de'
const SERVER = 'https://overpass.private.coffee/api/interpreter'
/** L'aire de la relation 51477, l'Allemagne. */
const GERMANY = 'area:3600051477'
/** Par latitude de départ, les longitudes des carrés de deux degrés que l'Allemagne touche. */
const SQUARES = { 47: [7, 9, 11, 13], 49: [5, 7, 9, 11, 13], 51: [5, 7, 9, 11, 13, 15], 53: [5, 7, 9, 11, 13] }

mkdirSync(CACHE, { recursive: true })
const wait = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000))
// `curl` plutôt que `fetch` : il lit le mandataire du système.
const curl = (args) =>
  new Promise((resolve) =>
    execFile('curl', ['-sS', '-m', '45', '-A', 'navi-build/1.0', ...args], { maxBuffer: 1e8, encoding: 'buffer' }, (error, out) =>
      resolve(error ? Buffer.alloc(0) : out),
    ),
  )

/** Les radars d'un carré, et les relations qui disent la vitesse et le sens contrôlés. */
async function ask(box) {
  const file = `${CACHE}/${box}.json`
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')).elements
  const query = `[out:json][timeout:25][maxsize:33554432];node[highway=speed_camera](${box})(${GERMANY});out;rel[type=enforcement][enforcement~"maxspeed|traffic_signals|average_speed"](${box});out body;node(r);out skel;`
  for (let attempt = 1; attempt <= 80; attempt++) {
    const text = (await curl(['--data-urlencode', `data=${query}`, SERVER])).toString()
    if (text.startsWith('{')) {
      const json = JSON.parse(text)
      // Une demande interrompue rend un début de liste et une remarque : à refaire.
      if (!json.remark) {
        writeFileSync(file, text)
        console.log(`${box} : ${json.elements.length} objets, essai ${attempt}`)
        await wait(5)
        return json.elements
      }
    }
    // Trop de demandes : on laisse souffler le serveur.
    await wait(/too many|429/i.test(text) ? 60 : 12)
  }
  throw new Error(`pas de réponse pour ${box}`)
}

const cams = new Map()
const nodes = new Map()
const rels = new Map()
for (const [row, columns] of Object.entries(SQUARES)) {
  const south = Number(row)
  for (const west of columns) {
    for (const e of await ask(`${south},${west},${south + 2},${west + 2}`)) {
      if (e.type === 'relation') rels.set(e.id, e)
      else {
        // Le même nœud revient sans ses étiquettes avec les relations.
        if (!nodes.has(e.id) || e.tags) nodes.set(e.id, e)
        if (e.tags?.highway === 'speed_camera') cams.set(e.id, { node: e, light: false, kmh: 0, headings: [] })
      }
    }
  }
}

const rad = Math.PI / 180
const meters = (a, b) => Math.hypot((a.lat - b.lat) * 110574, (a.lon - b.lon) * 111320 * Math.cos(a.lat * rad))
const bearing = (a, b) => (Math.atan2((b.lon - a.lon) * Math.cos(a.lat * rad), b.lat - a.lat) / rad + 360) % 360
const speed = (text) => (/^\d+$/.test(text ?? '') && Number(text) <= 130 ? Number(text) : 0)

for (const rel of rels.values()) {
  const member = (role) =>
    rel.members.filter((m) => m.role === role && m.type === 'node').map((m) => nodes.get(m.ref)).filter(Boolean)
  const [from] = member('from')
  const [to] = member('to')
  for (const device of member('device')) {
    const cam = cams.get(device.id)
    if (!cam) continue
    if (rel.tags.enforcement === 'traffic_signals') cam.light = true
    cam.kmh ||= speed(rel.tags.maxspeed)
    // Le sens contrôlé, quand la relation le dit : de `from` vers `to`, ou vers l'appareil.
    if (from && meters(from, to ?? device) > 15) cam.headings.push(bearing(from, to ?? device))
  }
}

// --- la route et la localité, lues dans les tuiles --------------------------

const template = JSON.parse((await curl(['https://tiles.openfreemap.org/planet'])).toString()).tiles[0]
const tiles = new Map()
function tile(z, x, y) {
  const key = `${z}_${x}_${y}`
  if (!tiles.has(key)) {
    tiles.set(
      key,
      (async () => {
        const file = `${CACHE}/${key}.pbf`
        if (!existsSync(file)) {
          const url = template.replace('{z}', z).replace('{x}', x).replace('{y}', y)
          const body = await curl(['--compressed', '-f', '--retry', '3', url])
          if (!body.length) throw new Error(`tuile ${key} introuvable`)
          writeFileSync(file, body)
        }
        return new VectorTile(new Pbf(readFileSync(file)))
      })(),
    )
  }
  return tiles.get(key)
}

/** Où tombe un point au zoom `z`, en tuiles et fractions de tuile. */
function onGrid({ lat, lon }, z) {
  const n = 2 ** z
  return [((lon + 180) / 360) * n, ((1 - Math.asinh(Math.tan(lat * rad)) / Math.PI) / 2) * n]
}
/** Mètres par tuile au zoom `z`, à cette latitude. */
const tileMeters = (lat, z) => (40075017 * Math.cos(lat * rad)) / 2 ** z

const REACH = { city: 3, town: 1.6, village: 1 }
async function placeOf(node) {
  const [x, y] = onGrid(node, 11)
  const size = tileMeters(node.lat, 11)
  let best = Infinity
  let name = ''
  for (const tx of [Math.floor(x - 0.5), Math.floor(x + 0.5)]) {
    for (const ty of [Math.floor(y - 0.5), Math.floor(y + 0.5)]) {
      const layer = (await tile(11, tx, ty)).layers.place
      for (let i = 0; layer && i < layer.length; i++) {
        const f = layer.feature(i)
        const reach = REACH[f.properties.class]
        if (!reach || !f.properties.name) continue
        const [[p]] = f.loadGeometry()
        // Une grande ville porte plus loin que le hameau d'à côté.
        const d = (Math.hypot(tx + p.x / layer.extent - x, ty + p.y / layer.extent - y) * size) / reach
        if (d < best) [best, name] = [d, f.properties.name]
      }
    }
  }
  return name
}

const NOT_DRIVEN = new Set(['path', 'track', 'rail', 'ferry', 'aerialway', 'transit'])
async function roadOf(node) {
  const [x, y] = onGrid(node, 14)
  const [tx, ty] = [Math.floor(x), Math.floor(y)]
  const size = tileMeters(node.lat, 14)
  const layer = (await tile(14, tx, ty)).layers.transportation_name
  let best = 40
  let name = ''
  for (let i = 0; layer && i < layer.length; i++) {
    const f = layer.feature(i)
    const label = f.properties.ref || f.properties.name
    if (!label || NOT_DRIVEN.has(f.properties.class)) continue
    for (const line of f.loadGeometry()) {
      for (let k = 1; k < line.length; k++) {
        const [a, b] = [line[k - 1], line[k]].map((p) => [(p.x / layer.extent - (x - tx)) * size, (p.y / layer.extent - (y - ty)) * size])
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
        const t = Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / (dx * dx + dy * dy || 1)))
        const d = Math.hypot(a[0] + dx * t, a[1] + dy * t)
        if (d < best) [best, name] = [d, label]
      }
    }
  }
  // Une route à plusieurs numéros : le premier suffit à la reconnaître. Les
  // tuiles collent la lettre au numéro d'une autre façon que les panneaux.
  return name.replace(/;.*/, '').replace(/^([A-Z]{1,3}) (?=\d)/, '$1')
}

const radars = []
const queue = [...cams.values()]
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let cam = queue.pop(); cam; cam = queue.pop()) {
      const { node, light, kmh, headings } = cam
      // Un appareil qui contrôle deux sens n'en a aucun à écarter.
      const same = headings.length > 0 && headings.every((h) => Math.abs(((h - headings[0] + 540) % 360) - 180) < 60)
      const signals = light || /traffic_signals/.test(`${node.tags.enforcement} ${node.tags.speed_camera}`)
      radars.push([
        Number(node.lat.toFixed(5)),
        Number(node.lon.toFixed(5)),
        signals ? 'light' : 'speed',
        speed(node.tags.maxspeed) || kmh,
        await roadOf(node),
        await placeOf(node),
        same ? Math.round(headings[0]) % 360 : -1,
      ])
    }
  }),
)
radars.sort((a, b) => a[0] - b[0] || a[1] - b[1])

writeFileSync(
  OUT,
  `// Fichier **engendré** par \`scripts/build-radars-de.mjs\` — ne pas l'éditer à la main.
//
// Les radars fixes d'Allemagne : © les contributeurs d'OpenStreetMap, ODbL.
// Montrés avant le départ seulement : voir \`src/navigation/car/radarsDe.ts\`.
//
// Engendré le ${new Date().toISOString().slice(0, 10)} — ${radars.length} radars.

/** Latitude, longitude, nature, vitesse (0 = inconnue), route, localité, sens contrôlé (-1 = inconnu). */
export type PackedRadarDe = readonly [number, number, 'speed' | 'light', number, string, string, number]

export const RADARS_DE: PackedRadarDe[] = [
${radars.map((r) => `  ${JSON.stringify(r)},`).join('\n')}
]
`,
)
const count = (test) => radars.filter(test).length
console.log(
  `${radars.length} radars ; vitesse ${count((r) => r[3] > 0)}, route ${count((r) => r[4])}, localité ${count((r) => r[5])}, ` +
    `sens ${count((r) => r[6] >= 0)}, feux ${count((r) => r[2] === 'light')}`,
)
