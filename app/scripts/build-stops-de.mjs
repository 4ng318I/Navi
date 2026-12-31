// Engendre `src/navigation/car/data/stopsDe.ts` : les feux et les passages à
// niveau relevés par OpenStreetMap (ODbL), sur l'Allemagne et ses abords.
//
//   node scripts/build-stops-de.mjs [dossier de cache] [cache]
//
// Avec « cache » en second, rien n'est demandé au serveur : le fichier est écrit
// avec les carrés déjà reçus, et `COVERED` ne nomme qu'eux — ailleurs, l'app ne
// dit rien des feux plutôt que d'annoncer zéro.
//
// Même façon de faire que `build-radars-de.mjs` : Overpass (private.coffee), un
// carré d'un degré à la fois (à deux, la Ruhr n'arrivait jamais), gardé dans le dossier de cache — relancer le
// script reprend où il s'était arrêté. À refaire une fois l'an.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const OUT = fileURLToPath(new URL('../src/navigation/car/data/stopsDe.ts', import.meta.url))
const CACHE = process.argv[2] ?? '/tmp/navi-stops-de'
const CACHE_ONLY = process.argv[3] === 'cache'
const SERVER = 'https://overpass.private.coffee/api/interpreter'
/** Par latitude de départ, les longitudes des carrés de deux degrés que l'Allemagne touche. */
const SQUARES = { 47: [7, 9, 11, 13], 49: [5, 7, 9, 11, 13], 51: [5, 7, 9, 11, 13, 15], 53: [5, 7, 9, 11, 13] }

mkdirSync(CACHE, { recursive: true })
const wait = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000))
// `curl` plutôt que `fetch` : il lit le mandataire du système.
const curl = (args) =>
  new Promise((resolve) =>
    execFile('curl', ['-sS', '-m', '100', '-A', 'navi-build/1.0', ...args], { maxBuffer: 2e8, encoding: 'buffer' }, (error, out) =>
      resolve(error ? Buffer.alloc(0) : out),
    ),
  )

/**
 * Les feux de carrefour et ceux d'un passage piéton — ils arrêtent autant —,
 * puis les passages à niveau, séparés par un comptage (`out count`).
 */
async function askPart(box) {
  const file = `${CACHE}/${box}.json`
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')).elements
  if (CACHE_ONLY) return null
  const query =
    `[out:json][timeout:60][maxsize:67108864];` +
    `(node[highway=traffic_signals](${box});node[highway=crossing][crossing=traffic_signals](${box}););out skel qt;` +
    `out count;node[railway=level_crossing](${box});out skel qt;`
  for (let attempt = 1; attempt <= 200; attempt++) {
    const text = (await curl(['--data-urlencode', `data=${query}`, SERVER])).toString()
    if (text.startsWith('{')) {
      const json = JSON.parse(text)
      // Une demande interrompue rend un début de liste et une remarque : à refaire.
      if (!json.remark) {
        writeFileSync(file, text)
        console.log(`${box} : ${json.elements.length} nœuds, essai ${attempt}`)
        await wait(2)
        return json.elements
      }
    }
    await wait(/too many|429/i.test(text) ? 60 : 10)
  }
  throw new Error(`pas de réponse pour ${box}`)
}

/**
 * Une liste de points en texte court : par carré d'un centième de degré, le
 * rang du carré (écart au précédent) et ses points en cent-millièmes — environ
 * un mètre. Relu par `unpackStops` (`src/navigation/car/stops.ts`).
 */
function pack(nodes) {
  const cells = new Map()
  for (const { lat, lon } of nodes) {
    const [y, x] = [Math.round(lat * 1e5) - 4_700_000, Math.round(lon * 1e5) - 500_000]
    const cell = Math.floor(y / 1000) * 2000 + Math.floor(x / 1000)
    if (!cells.has(cell)) cells.set(cell, new Set())
    cells.get(cell).add((y % 1000) * 1000 + (x % 1000))
  }
  const digits = (value) => value.toString(36)
  let previous = 0
  return [...cells.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([cell, spots]) => {
      const head = digits(cell - previous)
      previous = cell
      return `${head},${[...spots].sort((a, b) => a - b).map((s) => digits(s).padStart(4, '0')).join('')}`
    })
    .join(';')
}

/** Un carré de deux degrés, reçu en quatre ; `null` s'il en manque un. */
async function ask(south, west) {
  const parts = []
  for (const y of [south, south + 1]) for (const x of [west, west + 1]) parts.push(await askPart(`${y},${x},${y + 1},${x + 1}`))
  return parts.includes(null) ? null : parts
}

const signals = new Map()
const crossings = new Map()
const covered = {}
for (const [row, columns] of Object.entries(SQUARES)) {
  const south = Number(row)
  for (const west of columns) {
    const parts = await ask(south, west)
    if (!parts) continue
    ;(covered[south] ??= []).push(west)
    for (const nodes of parts) {
      let into = signals
      for (const e of nodes) {
        if (e.type === 'count') into = crossings
        else into.set(e.id, e)
      }
    }
  }
}

writeFileSync(
  OUT,
  `// Fichier **engendré** par \`scripts/build-stops-de.mjs\` — ne pas l'éditer à la main.
//
// Feux et passages à niveau : © les contributeurs d'OpenStreetMap, ODbL.
// Format et lecture : \`src/navigation/car/stops.ts\`.
//
// Engendré le ${new Date().toISOString().slice(0, 10)} — ${signals.size} feux, ${crossings.size} passages à niveau.

/** Les carrés de deux degrés couverts : par latitude de départ, leurs longitudes de départ. */
export const COVERED: Record<number, readonly number[]> = ${JSON.stringify(covered)}

export const SIGNALS = '${pack(signals.values())}'

export const CROSSINGS = '${pack(crossings.values())}'
`,
)
console.log(`${signals.size} feux, ${crossings.size} passages à niveau`)
