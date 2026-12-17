/**
 * Optional offline cartography, run from the project root.
 * Requires cwebp (libwebp) on PATH.
 * npm i --prefix /tmp/zmb-tools pngjs
 * NODE_PATH=/tmp/zmb-tools/node_modules node scripts/build-zambia-shade.cjs /tmp/zmb-tiles
 * Terrarium, Mapzen Terrain Tiles via AWS, https://github.com/tilezen/joerd/blob/master/docs/attribution.md
 * This is a shaded elevation model, not vegetation or land use.
 */
const fs = require('node:fs')
const { promisify } = require('node:util')
const curl = promisify(require('node:child_process').execFile)
const { PNG } = require('pngjs')
const { execFileSync } = require('node:child_process')
const cache = process.argv[2] || '/tmp/zmb-tiles'
fs.mkdirSync(cache, { recursive: true })
const tiles = new Map()
const queue = []
for (let x = 139; x <= 156; x++) {
  for (let y = 130; y <= 144; y++) queue.push([x, y])
}

async function worker() {
  while (queue.length) {
    const [x, y] = queue.shift()
    const file = cache + '/' + x + '-' + y + '.png'
    if (!fs.existsSync(file)) {
      const url = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/8/' + x + '/' + y + '.png'
      await curl('curl', ['-fsSL', '--retry', '2', url, '-o', file + '.part'])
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
  return tiles.get((x >> 8) * 256 + (y >> 8))[(y % 256) * 256 + (x % 256)]
}

// Bilinear interpolation reprojects Web Mercator samples to lon/lat on a regular grid.
const width = 4320,
  height = 3240
const dem = new Float32Array(width * height)
function project() {
  for (let j = 0; j < height; j++) {
    const phi = ((-4 - (j + 0.5) / 180) * Math.PI) / 180
    const y = (1 - Math.asinh(Math.tan(phi)) / Math.PI) * 32768 - 0.5
    const t = Math.floor(y),
      dy = y - t
    for (let i = 0; i < width; i++) {
      const x = ((196 + (i + 0.5) / 180) / 360) * 65536 - 0.5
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
    // Northwest lighting at two spatial scales. Compress the steepest slopes.
    let light = 0
    if (n > width * 5 && n < dem.length - width * 5 && n % width > 4 && n % width < width - 5) {
      const gradient = (r) => dem[n + r] - dem[n - r] + dem[n + width * r] - dem[n - width * r]
      light = 46 * Math.tanh(gradient(1) / 140 + gradient(4) / 520)
    }
    for (let i = 1; i < 4; i++) {
      data[4 * n + i - 1] = Math.max(0, Math.min(255, a[i] + (b[i] - a[i]) * fraction + light))
    }
    data[4 * n + 3] = 255
  }
  fs.mkdirSync('public/geo', { recursive: true })
  execFileSync('cwebp', ['-quiet', '-q', '78', '-o', 'public/geo/zambia-shade.webp', '--', '-'], {
    input: PNG.sync.write({ data, width, height }),
  })
}
Promise.all(Array.from({ length: 6 }, worker)).then(() => {
  project()
  paint()
})
