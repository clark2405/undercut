import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Circuit } from '../engine/circuit'
import { type Box, groupCorners, heightColor, placeCorners, type Point, sectorOf } from './map-paint'

const folder = 'public/data/circuits/'
const files = readdirSync(folder).filter((f) => f.endsWith('.json') && !f.endsWith('.far.json'))
const read = (f: string) => JSON.parse(readFileSync(folder + f, 'utf8')) as Circuit

function fitted(track: Point[], area: Box): Point[] {
  const xs = track.map((p) => p[0])
  const ys = track.map((p) => p[1])
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)]
  const k = Math.min((area.w - 60) / (Math.max(...xs) - x0), (area.h - 60) / (Math.max(...ys) - y0))
  return track.map(([x, y]) => [area.x + 30 + (x - x0) * k, area.y + 30 + (y - y0) * k])
}

describe('corner labels', () => {
  it.each(files)('fit on the map without covering each other or the road: %s', (f) => {
    const { track, corners } = read(f)
    const area = { x: 6, y: 66, w: 868, h: 384 }
    const road = fitted(track, area)
    const labels = placeCorners(corners, road, area, [], (t) => t.length * 6.5)
    expect(labels.length).toBeGreaterThanOrEqual(groupCorners(corners).length * 0.9)
    labels.forEach(({ box: a }, i) => {
      expect(a.x >= area.x && a.y >= area.y && a.x + a.w <= area.x + area.w && a.y + a.h <= area.y + area.h).toBe(true)
      expect(road.some(([x, y]) => x > a.x && x < a.x + a.w && y > a.y && y < a.y + a.h)).toBe(false)
      for (const { box: b } of labels.slice(i + 1))
        expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true)
    })
  })

  it('joins corners that share a name, but only next to each other', () => {
    const groups = groupCorners([[1, 10, 'Chicane'], [2, 12, 'Chicane'], [3, 40], [4, 60, 'Chicane']])
    expect(groups.map((g) => [g.first, g.last, g.name])).toEqual([[1, 2, 'Chicane'], [3, 3, undefined], [4, 4, 'Chicane']])
  })
})

it('colours sectors and heights', () => {
  expect([0, 99, 100, 199, 200, 799].map((i) => sectorOf([100, 200], i))).toEqual([0, 0, 1, 1, 2, 2])
  expect([0, 1].map(heightColor)).toEqual(['rgb(13 8 135)', 'rgb(240 249 33)'])
})

it.each(files)('has sectors and corners in order round the lap: %s', (f) => {
  const { track, sectors, corners } = read(f)
  expect(sectors[0]).toBeGreaterThan(track.length * 0.15)
  expect(sectors[1]).toBeGreaterThan(sectors[0] + track.length * 0.15)
  expect(sectors[1]).toBeLessThan(track.length * 0.9)
  expect(corners.length).toBeGreaterThanOrEqual(10)
  corners.forEach(([n, point], i) => {
    expect(n).toBe(i + 1)
    if (i) expect(point).toBeGreaterThan(corners[i - 1][1])
  })
})
