import { readFileSync } from 'node:fs'
import type * as THREE from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { raceIndex } from '../engine/testing'
import type { RaceFile } from '../engine/types'
import { PARTNERS, TITLES } from './car-brands'
import { type Brush, type Chart, LAYOUT, LiverySheets, placeOn, type Point } from './car-livery'
import { recolored } from './car-sheet-kit'
import { designFor } from './car-sheets'
import { DESIGNS_24 } from './car-sheets-2024'
import { DESIGNS_25 } from './car-sheets-2025'
import { DESIGNS_26, ONE_OFFS_26 } from './car-sheets-2026'
import { ONE_OFFS_24 } from './car-one-offs-2024'
import { ONE_OFFS_25 } from './car-one-offs-2025'
import { SPECIALS, specialFor } from './liveries'

const charts = Object.keys(LAYOUT) as Chart[]
const races = raceIndex().map(({ id }) => ({ id, drivers: (JSON.parse(readFileSync(`public/data/${id}.json`, 'utf8')) as RaceFile).drivers }))
const ONE_OFFS = { ...ONE_OFFS_24, ...ONE_OFFS_25, ...ONE_OFFS_26 }
const every = [
  ...Object.entries(DESIGNS_24).map(([team, design]) => [`${team} of 2024`, design] as const), ...Object.entries(DESIGNS_25).map(([team, design]) => [`${team} of 2025`, design] as const), ...Object.entries(DESIGNS_26),
  ...Object.entries(ONE_OFFS).flatMap(([race, teams]) => Object.entries(teams).map(([team, design]) => [`${team} in ${race}`, design] as const)),
]

/** A brush that only notes what it is asked to draw. */
function notes(part: Chart, side: 1 | -1) {
  const [colors, points, words, at]: [string[], Point[], string[], Point[]] = [[], [], [], []]
  const b: Brush = {
    part, side,
    fill: (color) => void colors.push(color),
    shape: (color, line) => { colors.push(color); points.push(...line) },
    line: (color, _, line) => { colors.push(color); points.push(...line) },
    stripe: (color, _, __, line) => { colors.push(color); points.push(...line) },
    fade: (one, two, start, end, line = []) => { colors.push(one, two); points.push(start, end, ...line) },
    round: (color, middle) => { colors.push(color); points.push(middle) },
    word: (name, how) => { words.push(name); at.push(how.at); colors.push(how.color, how.second ?? how.color, how.outline ?? how.color) },
    tile: ([a0, u0], [a1, u1], [da, du], draw) => {
      for (let row = 0; u0 + row * du <= u1; row++) for (let column = 0; a0 + column * da <= a1; column++) draw([a0 + column * da, u0 + row * du], column, row)
    },
  }
  return { b, colors, points, words, at }
}

describe('drawn liveries', () => {
  it('has one for every car, one-offs too', () => {
    const plain = races.flatMap(({ id, drivers }) => drivers.filter((d) => !designFor(id, d)).map((d) => `${id} ${d.team}`))
    expect(plain).toEqual([])
  })

  it('has one-offs only for cars that had one', () => {
    for (const [race, teams] of Object.entries(ONE_OFFS)) for (const team of Object.keys(teams)) {
      expect(SPECIALS.some((s) => s.team === team && s.races.includes(race)), `${team} in ${race}`).toBe(true)
    }
  })

  it('leaves a one-off without a drawing to the plain areas of colour', () => {
    for (const { id, drivers } of races) for (const d of drivers) {
      if (specialFor(id, d) && !ONE_OFFS[id]?.[d.team]) expect(designFor(id, d)).toBeUndefined()
    }
  })

  it.each(every)('%s is drawn with full colours, known names and words that lie on their part', (_, design) => {
    for (const part of charts) for (const side of [1, -1] as const) {
      const { b, colors, points, words, at } = notes(part, side)
      design[part]?.(b)
      for (const c of colors) expect(c).toMatch(/^#[0-9a-f]{6}$/i)
      for (const p of points) expect(p.every(Number.isFinite), part).toBe(true)
      for (const name of words) expect(name in TITLES || name in PARTNERS, name).toBe(true)
      const { along, up } = LAYOUT[part]
      for (const [a, u] of at) expect(a > along[0] && a < along[1] && u > up[0] && u < up[1], `${part} ${a} ${u}`).toBe(true)
    }
  })

  it('keeps the parts apart on the sheet', () => {
    const boxes = Object.values(LAYOUT)
    for (const [i, a] of boxes.entries()) {
      expect(a.x + a.w).toBeLessThanOrEqual(1024)
      expect(a.y + a.h).toBeLessThanOrEqual(512)
      for (const b of boxes.slice(i + 1)) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true)
    }
    for (const chart of charts) for (const [along, up] of [[-9, -9], [9, 9], [1, 0.5]]) {
      const [u, v] = placeOn(chart, along, up)
      const { x, y, w, h } = LAYOUT[chart]
      expect(u * 1024).toBeGreaterThanOrEqual(x)
      expect(u * 1024).toBeLessThanOrEqual(x + w)
      expect(v * 1024).toBeGreaterThanOrEqual(y)
      expect(v * 1024).toBeLessThanOrEqual(y + h)
    }
  })

  it('swaps colours by side', () => {
    const design = recolored({ pod: (b) => b.fill('#ffffff') }, (color, side) => (side > 0 ? color : '#000000'))
    const [left, right] = [notes('pod', 1), notes('pod', -1)]
    design.pod!(left.b)
    design.pod!(right.b)
    expect([left.colors, right.colors]).toEqual([['#ffffff'], ['#000000']])
  })

  it('makes do without a canvas', () => {
    const sheets = new LiverySheets([DESIGNS_26.Audi, undefined])
    expect([...sheets.layerOf]).toEqual([-1, -1, -1, -1])
    expect(sheets.step(undefined as never)).toBe(false)
  })
})

describe('sheets on the graphics card', () => {
  afterEach(() => void vi.unstubAllGlobals())
  /** Ten cars of ten teams and one without a design, on a card that only notes what is sent to it. */
  const race = () => {
    const context: object = new Proxy({}, { get: (_, key) => (key === 'measureText' ? () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 10 }) : () => context), set: () => true })
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) })
    const sheets = new LiverySheets([...Object.values(DESIGNS_26).slice(0, 10), undefined])
    const sent: { map: THREE.Texture; layer: number }[] = []
    const renderer = { copyTextureToTexture: (_: unknown, map: THREE.Texture, __: unknown, at: THREE.Vector3) => void sent.push({ map, layer: at.z }) } as unknown as THREE.WebGLRenderer
    const at = (car: number) => [...sheets.layerOf.slice(car * 2, car * 2 + 2)]
    return { sheets, sent, renderer, at }
  }

  it('gives every car a small sheet, and a large one to those in front only', () => {
    const { sheets, sent, renderer, at } = race()
    sheets.finish(renderer, [4, 2, 7], [4, 2])
    expect(sent).toHaveLength(12)
    // The nearest car comes first.
    expect(sent[0].layer).toBe(4)
    for (let car = 0; car < 10; car++) expect(at(car)).toEqual([car, [4, 2].indexOf(car)])
    expect(at(10)).toEqual([-1, -1])
    expect(sheets.large.value.image).toMatchObject({ width: 1024, depth: 3 })
    expect(sheets.small.value.image).toMatchObject({ width: 512, depth: 10 })
  })

  it('passes large sheets on, and takes them away from the old car before they change', () => {
    const { sheets, sent, renderer, at } = race()
    sheets.finish(renderer, [], [0, 1, 2])
    const before = sent.length
    while (at(0)[1] >= 0) sheets.step(renderer, [], [1, 2, 3])
    expect(sent).toHaveLength(before)
    sheets.finish(renderer, [], [1, 2, 3])
    expect([0, 1, 2, 3].map((car) => at(car)[1])).toEqual([-1, 1, 2, 0])
  })

  it('ignores a car that only flits by', () => {
    const { sheets, sent, renderer } = race()
    sheets.finish(renderer, [], [])
    for (let i = 0; i < 40; i++) sheets.step(renderer, [], [i % 8])
    expect(sent).toHaveLength(10)
  })

  it('lets go of the large sheets when no car is close, and of all when the race is left', () => {
    const { sheets, renderer, at } = race()
    sheets.finish(renderer, [], [0])
    const freed: string[] = []
    sheets.large.value.addEventListener('dispose', () => freed.push('large'))
    sheets.small.value.addEventListener('dispose', () => freed.push('small'))
    for (let i = 0; i < 1000; i++) sheets.step(renderer, [], [])
    expect(freed).toEqual(['large'])
    expect(at(0)).toEqual([0, -1])
    expect(sheets.large.value.image.width).toBe(1)
    sheets.dispose()
    expect(freed).toEqual(['large', 'small'])
  })
})
