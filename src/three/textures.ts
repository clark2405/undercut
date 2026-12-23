import * as THREE from 'three'

/** A repeatable stream of numbers from 0 to 1, so the scenery is the same on every visit. */
export function random(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function canvasTexture(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d')!)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function repeating(size: number, paint: (ctx: CanvasRenderingContext2D) => void, h = size) {
  const texture = canvasTexture(size, h, paint)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  return texture
}

/** Speckle that gives plain surfaces something to move past. */
export const grain = () =>
  repeating(256, (ctx) => {
    const next = random(7)
    ctx.fillStyle = '#808080'
    ctx.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 9000; i++) {
      const v = 80 + next() * 100
      ctx.fillStyle = `rgba(${v},${v},${v},.5)`
      const s = 1 + next() * 3
      ctx.fillRect(next() * 256, next() * 256, s, s)
    }
  })

const SHIRTS = ['#dcdcdc', '#b04a48', '#3d5488', '#c9a24a', '#c67a45', '#33383d', '#5a8482', '#b4b9be', '#8c9299', '#a7adb3']

/** Rows of seats with a crowd: 12 m along by 6 rows. */
export const crowd = () =>
  repeating(256, (ctx) => {
    const next = random(11)
    ctx.fillStyle = '#6d747b'
    ctx.fillRect(0, 0, 256, 128)
    const row = 128 / 6
    for (let r = 0; r < 6; r++) {
      ctx.fillStyle = '#3c4248'
      ctx.fillRect(0, r * row, 256, 4)
      for (let i = 0; i < 24; i++) {
        if (next() < 0.14) continue
        const x = i * (256 / 24) + 1.5
        ctx.fillStyle = SHIRTS[Math.floor(next() * SHIRTS.length)]
        ctx.fillRect(x, r * row + 10, 8, 10)
        ctx.fillStyle = ['#e3b98f', '#c68a5c', '#8a5a3b'][Math.floor(next() * 3)]
        ctx.fillRect(x + 2, r * row + 5, 4, 5)
      }
    }
  }, 128)

/** One storey of windows, 8 m wide and 3.5 m tall. Drawn light so the wall colour shows. */
export const windows = () =>
  repeating(128, (ctx) => {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, 128, 64)
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = '#8492a0'
      ctx.fillRect(i * 32 + 8, 16, 16, 28)
    }
  }, 64)

/** Which of those windows are lit at night. */
export const litWindows = () =>
  repeating(512, (ctx) => {
    const next = random(5)
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, 512, 512)
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 16; x++) {
        if (next() > 0.4) continue
        ctx.fillStyle = next() > 0.3 ? '#ffd98a' : '#cfe4ff'
        ctx.fillRect(x * 32 + 8, y * 64 + 16, 16, 28)
      }
    }
  })

export function labelTexture(text: string, color: string, back = '#ffffff') {
  return canvasTexture(192, 80, (ctx) => {
    ctx.fillStyle = back
    ctx.beginPath()
    ctx.roundRect(4, 4, 184, 72, 14)
    ctx.fill()
    ctx.fillStyle = color
    ctx.fillRect(16, 16, 12, 48)
    ctx.fillStyle = '#15181a'
    ctx.font = '700 48px B612, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, 108, 43)
  })
}

/** Corner numbers on one sheet, eight across. */
export const boardTexture = (numbers: number[]) =>
  canvasTexture(512, 256, (ctx) => {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 512, 256)
    ctx.fillStyle = '#15181a'
    ctx.font = '700 44px B612, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    numbers.slice(0, 32).forEach((n, i) => {
      ctx.fillText(String(n), (i % 8) * 64 + 32, Math.floor(i / 8) * 64 + 35)
      ctx.lineWidth = 4
      ctx.strokeStyle = '#15181a'
      ctx.strokeRect((i % 8) * 64 + 3, Math.floor(i / 8) * 64 + 3, 58, 58)
    })
  })
