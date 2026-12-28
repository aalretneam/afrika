/**
 * Optional offline cartography, run from the project root.
 * Requires cwebp (libwebp) on PATH.
 * npm i --prefix /tmp/drc-tools pngjs
 * NODE_PATH=/tmp/drc-tools/node_modules node scripts/build-drc-shade.cjs /tmp/drc-tiles
 * Terrarium, Mapzen Terrain Tiles via AWS, https://github.com/tilezen/joerd/blob/master/docs/attribution.md
 * This is a shaded elevation model, not vegetation or land use.
 * Same method and 180 samples per degree as scripts/build-zambia-shade.cjs.
 * The shade frame is wider than the country pad so the raster fills the
 * atlas view, including a tall canvas, instead of sitting as a rectangle.
 * Hillshade uses the same northwest slope formula as Zambia, with a
 * stronger gain so Congo Basin relief reads closer to the Zambia plate.
 */
const fs = require('node:fs')
const { promisify } = require('node:util')
const curl = promisify(require('node:child_process').execFile)
const { PNG } = require('pngjs')
const { execFileSync } = require('node:child_process')

const cache = process.argv[2] || '/tmp/drc-tiles'
fs.mkdirSync(cache, { recursive: true })

const map = JSON.parse(fs.readFileSync('src/data/drc-map.json', 'utf8'))
const west = Number(map.shade.west)
const south = Number(map.shade.south)
const east = Number(map.shade.east)
const north = Number(map.shade.north)
const samples = 180
const width = Math.round((east - west) * samples)
const height = Math.round((north - south) * samples)
if (width < 2 || height < 2) throw new Error('empty DRC shade frame')

function mercatorX(lon) {
  return ((lon + 180) / 360) * 65536 - 0.5
}
function mercatorY(lat) {
  const phi = (lat * Math.PI) / 180
  return (1 - Math.asinh(Math.tan(phi)) / Math.PI) * 32768 - 0.5
}

const x0 = Math.floor(mercatorX(west) / 256)
const x1 = Math.floor(mercatorX(east) / 256) + 1
const y0 = Math.floor(mercatorY(north) / 256)
const y1 = Math.floor(mercatorY(south) / 256) + 1
const tiles = new Map()
const queue = []
for (let x = x0; x <= x1; x++) {
  for (let y = y0; y <= y1; y++) queue.push([x, y])
}
console.log(`shade ${width}x${height} tiles x ${x0}-${x1} y ${y0}-${y1} count ${queue.length}`)

async function worker() {
  while (queue.length) {
    const [x, y] = queue.shift()
    const file = cache + '/' + x + '-' + y + '.png'
    if (!fs.existsSync(file)) {
      const url = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/8/' + x + '/' + y + '.png'
      await curl('curl', ['-fsSL', '--retry', '3', url, '-o', file + '.part'])
      fs.renameSync(file + '.part', file)
    }
    const { data } = PNG.sync.read(fs.readFileSync(file))
    const heights = new Float32Array(256 * 256)
    for (let n = 0; n < heights.length; n++) {
      heights[n] = data[4 * n] * 256 + data[4 * n + 1] + data[4 * n + 2] / 256 - 32768
    }
    tiles.set(x * 256 + y, heights)
  }
}

function at(x, y) {
  const tile = tiles.get((x >> 8) * 256 + (y >> 8))
  if (!tile) throw new Error('missing terrarium tile for ' + x + ',' + y)
  return tile[(y & 255) * 256 + (x & 255)]
}

const dem = new Float32Array(width * height)
function project() {
  for (let j = 0; j < height; j++) {
    const lat = north - (j + 0.5) / samples
    const y = mercatorY(lat)
    const t = Math.floor(y),
      dy = y - t
    for (let i = 0; i < width; i++) {
      const lon = west + (i + 0.5) / samples
      const x = mercatorX(lon)
      const l = Math.floor(x),
        dx = x - l
      dem[j * width + i] =
        (at(l, t) * (1 - dx) + at(l + 1, t) * dx) * (1 - dy) +
        (at(l, t + 1) * (1 - dx) + at(l + 1, t + 1) * dx) * dy
    }
  }
}

const colors = [
  [-500, 140, 183, 163],
  [350, 165, 198, 168],
  [750, 192, 212, 177],
  [1000, 212, 222, 189],
  [1250, 233, 229, 199],
  [1500, 235, 215, 179],
  [1850, 210, 177, 142],
  [2500, 196, 166, 149],
  [4500, 255, 255, 255],
]
function paint() {
  const data = Buffer.alloc(width * height * 4)
  for (let n = 0; n < dem.length; n++) {
    const h = dem[n]
    let j = 1
    while (j < colors.length - 1 && h > colors[j][0]) j++
    const a = colors[j - 1],
      b = colors[j]
    const fraction = (h - a[0]) / (b[0] - a[0])
    let light = 0
    if (n > width * 5 && n < dem.length - width * 5 && n % width > 4 && n % width < width - 5) {
      const gradient = (r) => dem[n + r] - dem[n - r] + dem[n + width * r] - dem[n - width * r]
      light = 78 * Math.tanh(gradient(1) / 78 + gradient(4) / 280)
    }
    for (let i = 1; i < 4; i++) {
      data[4 * n + i - 1] = Math.max(0, Math.min(255, a[i] + (b[i] - a[i]) * fraction + light))
    }
    data[4 * n + 3] = 255
  }
  fs.mkdirSync('public/geo', { recursive: true })
  execFileSync('cwebp', ['-quiet', '-q', '78', '-o', 'public/geo/drc-shade.webp', '--', '-'], {
    input: PNG.sync.write({ data, width, height }),
  })
  console.log('wrote public/geo/drc-shade.webp', fs.statSync('public/geo/drc-shade.webp').size)
}
Promise.all(Array.from({ length: 8 }, worker)).then(() => {
  project()
  paint()
})
