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

export function labelTexture(text: string, color: string, back = '#ffffff') {
  return canvasTexture(192, 80, (ctx) => {
    ctx.fillStyle = back
    ctx.beginPath()
    ctx.roundRect(4, 4, 184, 72, 14)
    ctx.fill()
    ctx.fillStyle = color
    ctx.fillRect(16, 16, 12, 48)
    ctx.fillStyle = '#15181a'
    ctx.font = '700 48px "Archivo Variable", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, 108, 43)
  })
}
