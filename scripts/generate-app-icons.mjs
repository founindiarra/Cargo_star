import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const OUT = path.resolve('assets/images')
const NAVY = [30, 58, 138, 255]
const NAVY_DARK = [15, 31, 75, 255]
const BLUE = [43, 76, 168, 255]
const RED = [220, 38, 38, 255]
const RED_DARK = [185, 28, 28, 255]
const WHITE = [255, 255, 255, 255]
const TRANSPARENT = [0, 0, 0, 0]

const clamp = (n, a, b) => Math.max(a, Math.min(b, n))

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc ^= byte
    for (let i = 0; i < 8; i += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const name = Buffer.from(type)
  const body = Buffer.concat([name, data])
  const size = Buffer.alloc(4)
  const crc = Buffer.alloc(4)
  size.writeUInt32BE(data.length)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([size, body, crc])
}

function savePng(filename, image) {
  const { width, height, pixels } = image
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 4 + 1)
    raw[row] = 0
    pixels.copy(raw, row + 1, y * width * 4, (y + 1) * width * 4)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
  fs.writeFileSync(path.join(OUT, filename), png)
}

function canvas(width, height, color = TRANSPARENT) {
  const pixels = Buffer.alloc(width * height * 4)
  for (let i = 0; i < width * height; i += 1) {
    pixels[i * 4] = color[0]
    pixels[i * 4 + 1] = color[1]
    pixels[i * 4 + 2] = color[2]
    pixels[i * 4 + 3] = color[3]
  }
  return { width, height, pixels }
}

function blend(image, x, y, color) {
  x = Math.round(x)
  y = Math.round(y)
  if (x < 0 || y < 0 || x >= image.width || y >= image.height || color[3] === 0) return
  const i = (y * image.width + x) * 4
  const alpha = color[3] / 255
  const back = image.pixels[i + 3] / 255
  const out = alpha + back * (1 - alpha)
  if (out === 0) return
  for (let c = 0; c < 3; c += 1) {
    image.pixels[i + c] = Math.round((color[c] * alpha + image.pixels[i + c] * back * (1 - alpha)) / out)
  }
  image.pixels[i + 3] = Math.round(out * 255)
}

function polygon(image, points, color) {
  const minY = clamp(Math.floor(Math.min(...points.map((p) => p[1]))), 0, image.height - 1)
  const maxY = clamp(Math.ceil(Math.max(...points.map((p) => p[1]))), 0, image.height - 1)
  for (let y = minY; y <= maxY; y += 1) {
    const intersections = []
    for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
      const [xi, yi] = points[i]
      const [xj, yj] = points[j]
      if ((yi > y) !== (yj > y)) intersections.push(xi + ((y - yi) * (xj - xi)) / (yj - yi))
    }
    intersections.sort((a, b) => a - b)
    for (let i = 0; i < intersections.length; i += 2) {
      const x0 = clamp(Math.ceil(intersections[i]), 0, image.width - 1)
      const x1 = clamp(Math.floor(intersections[i + 1]), 0, image.width - 1)
      for (let x = x0; x <= x1; x += 1) blend(image, x, y, color)
    }
  }
}

function circle(image, cx, cy, radius, color) {
  const y0 = clamp(Math.floor(cy - radius), 0, image.height - 1)
  const y1 = clamp(Math.ceil(cy + radius), 0, image.height - 1)
  for (let y = y0; y <= y1; y += 1) {
    const dx = Math.sqrt(Math.max(0, radius * radius - (y - cy) ** 2))
    for (let x = Math.ceil(cx - dx); x <= Math.floor(cx + dx); x += 1) blend(image, x, y, color)
  }
}

function starPoints(cx, cy, outer, inner, rotation = -Math.PI / 2) {
  return Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 === 0 ? outer : inner
    const angle = rotation + (i * Math.PI) / 5
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]
  })
}

function drawMark(image, monochrome = false) {
  const s = image.width
  const white = monochrome ? WHITE : WHITE
  const red = monochrome ? WHITE : RED
  const redDark = monochrome ? WHITE : RED_DARK

  // Main star: large, simple silhouette that remains legible on a launcher.
  polygon(image, starPoints(s * 0.5, s * 0.47, s * 0.285, s * 0.125), white)

  // Cargo container crossing the star.
  polygon(image, [
    [s * 0.30, s * 0.47], [s * 0.70, s * 0.42], [s * 0.70, s * 0.56], [s * 0.30, s * 0.61],
  ], red)
  for (let x = 0.345; x <= 0.655; x += 0.062) {
    polygon(image, [
      [s * x, s * (0.465 - (x - 0.30) * 0.125)],
      [s * (x + 0.012), s * (0.463 - (x - 0.30) * 0.125)],
      [s * (x + 0.012), s * (0.582 - (x - 0.30) * 0.125)],
      [s * x, s * (0.584 - (x - 0.30) * 0.125)],
    ], redDark)
  }

  // Forward arrow under the container.
  polygon(image, [
    [s * 0.27, s * 0.64], [s * 0.61, s * 0.60], [s * 0.61, s * 0.565],
    [s * 0.76, s * 0.63], [s * 0.63, s * 0.735], [s * 0.625, s * 0.685],
    [s * 0.30, s * 0.72],
  ], red)
}

function downsample(source, width, height) {
  const target = canvas(width, height)
  const sx = source.width / width
  const sy = source.height / height
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const sums = [0, 0, 0, 0]
      let count = 0
      for (let yy = Math.floor(y * sy); yy < Math.floor((y + 1) * sy); yy += 1) {
        for (let xx = Math.floor(x * sx); xx < Math.floor((x + 1) * sx); xx += 1) {
          const i = (yy * source.width + xx) * 4
          for (let c = 0; c < 4; c += 1) sums[c] += source.pixels[i + c]
          count += 1
        }
      }
      const o = (y * width + x) * 4
      for (let c = 0; c < 4; c += 1) target.pixels[o + c] = Math.round(sums[c] / count)
    }
  }
  return target
}

function createIcon() {
  const hi = canvas(2048, 2048, NAVY)
  // Quiet structural accents behind the mark, still fully opaque for iOS.
  polygon(hi, [[0, 0], [2048, 0], [2048, 310], [0, 850]], NAVY_DARK)
  polygon(hi, [[0, 1510], [2048, 950], [2048, 2048], [0, 2048]], BLUE)
  drawMark(hi)
  savePng('app-icon.png', downsample(hi, 1024, 1024))
}

function createAdaptive() {
  const bgHi = canvas(2048, 2048, NAVY)
  polygon(bgHi, [[0, 0], [2048, 0], [2048, 310], [0, 850]], NAVY_DARK)
  polygon(bgHi, [[0, 1510], [2048, 950], [2048, 2048], [0, 2048]], BLUE)
  savePng('android-icon-background-v2.png', downsample(bgHi, 1024, 1024))

  const fgHi = canvas(2048, 2048)
  drawMark(fgHi)
  savePng('android-icon-foreground-v2.png', downsample(fgHi, 1024, 1024))

  const monoHi = canvas(864, 864)
  drawMark(monoHi, true)
  savePng('android-icon-monochrome-v2.png', downsample(monoHi, 432, 432))
}

function createFavicon() {
  const hi = canvas(384, 384, NAVY)
  drawMark(hi)
  savePng('favicon-v2.png', downsample(hi, 48, 48))
}

fs.mkdirSync(OUT, { recursive: true })
createIcon()
createAdaptive()
createFavicon()
console.log('Generated CARGO STAR app icon family in', OUT)
