import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { raceIndex } from '../engine/testing'
import type { RaceFile } from '../engine/types'
import { ASPECT, BADGE, BRAND_SHEET, brandTexture, type CellId, cellOf, crestOf, isTall, PARTNERS, SERIES_PARTNER, sponsorsOf, TITLES, TYRE_BRAND } from './car-brands'
import { brandsAt, contrast, decalShader, inksOn, layDecals, placesFor } from './car-decals'
import { buildCar, GENERATIONS, podOf } from './cars'
import { TEAMS } from './liveries'

const generations = [2022, 2026] as const
const placesOf = (g: (typeof generations)[number]) => placesFor(g === 2022, GENERATIONS[g].wheelbase / 2)
const laid = Object.fromEntries(generations.map((g) => [g, layDecals(buildCar(g), placesOf(g))]))

/** Names that were on real cars, or on the series itself, between 2022 and 2026. None may turn up here. */
const REAL = `aramco cognizant petronas ineos crowdstrike amd teamviewer hp hewlettpackard shell santander rayban richardmille puma ceva bitdefender ibm unicredit
  google chrome android gemini mastercard okx dell cisco darktrace goldmansachs monster hilton velo vuse tezos dpworld splunk jackdaniels castrol estrellagalicia
  oracle bybit mobil honda ford visa cashapp tagheuer rauch hugo siemens arctic bwt eni mercadolibre binance renault microsoft castore moneygram chipotle toyota gazoo
  haas stake kick everrave sauber alfaromeo orlen atlassian duracell gulf komatsu kraken santander barclays stephens revolut adidas audi cadillac tommyhilfiger jimbeam
  tweglobal pirelli rolex dhl aws amazon salesforce lenovo qatarairways heineken cryptocom msc lvmh moethennessy louisvuitton americanexpress globant pepsico
  marriott whatsapp meta snapdragon qualcomm akkodis solera signify nexo bose perplexity glean maaden citi sap adobe pwc allwyn`.split(/\s+/)
const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')
/** How many letters have to change to turn one word into the other. */
const distance = (a: string, b: string) => {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) row = row.reduce<number[]>((next, up, j) => [...next, j ? Math.min(up + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) : i], [])
  return row[b.length]
}

describe('partners on the cars', () => {
  const all = { ...TITLES, ...PARTNERS }

  it('gives every team in every season a title partner of its own', () => {
    for (const [season, teams] of Object.entries(TEAMS)) {
      const titles = Object.keys(teams).map((team) => sponsorsOf(team).title)
      expect(titles.every((t) => t in TITLES), season).toBe(true)
      expect(new Set(titles).size, season).toBe(titles.length)
    }
    // Also under the names used in the race files.
    for (const { id } of raceIndex()) {
      const { drivers }: RaceFile = JSON.parse(readFileSync(`public/data/${id}.json`, 'utf8'))
      expect(new Set(drivers.map((d) => sponsorsOf(d.team).title)).size, id).toBe(new Set(drivers.map((d) => d.team)).size)
    }
  })

  it('adds five to eight smaller partners, each once', () => {
    for (const team of new Set(Object.values(TEAMS).flatMap(Object.keys))) {
      const { partners } = sponsorsOf(team)
      expect(partners.length, team).toBeGreaterThanOrEqual(5)
      expect(partners.length, team).toBeLessThanOrEqual(8)
      expect(new Set(partners).size, team).toBe(partners.length)
      expect(partners).not.toContain(SERIES_PARTNER)
    }
  })

  it('uses no real sponsor, nor a name close to one', () => {
    for (const { name } of [...Object.values(all), TYRE_BRAND]) {
      for (const real of REAL) {
        const word = plain(name)
        expect(real.length > 3 ? word.includes(real) : word === real, `${name} and ${real}`).toBe(false)
        expect(distance(word, real), `${name} and ${real}`).toBeGreaterThan(3)
      }
    }
  })

  it('keeps every brand in its own part of a texture that a phone can take', () => {
    expect(Math.max(BRAND_SHEET.width, BRAND_SHEET.height)).toBeLessThanOrEqual(2048)
    const ids: CellId[] = [...(Object.keys(all) as (keyof typeof all)[]), ...(Object.keys(TITLES) as (keyof typeof TITLES)[]).map(crestOf), BADGE]
    const boxes = ids.map(cellOf)
    boxes.forEach(([u, v, hu, hv], i) => {
      expect(Math.min(u - hu, v - hv)).toBeGreaterThanOrEqual(-1e-9)
      expect(Math.max(u + hu, v + hv)).toBeLessThanOrEqual(1 + 1e-9)
      expect((hu * BRAND_SHEET.width) / (hv * BRAND_SHEET.height)).toBeCloseTo(isTall(ids[i]) ? 340 / 142 : ASPECT, 1)
      for (const [u2, v2, hu2, hv2] of boxes.slice(i + 1)) expect(Math.abs(u - u2) > hu + hu2 - 1e-6 || Math.abs(v - v2) > hv + hv2 - 1e-6).toBe(true)
    })
  })

  it('works without a canvas', () => {
    expect(brandTexture()).toBeInstanceOf(THREE.DataTexture)
  })
})

describe.each(generations)('brands on the %i bodywork', (generation) => {
  const decals = laid[generation]

  it('lie flat and wholly on their own part', () => {
    for (const d of decals) {
      expect(d.hit, `${d.part} ${d.slot}`).toBe(1)
      expect(d.bend, `${d.part} ${d.slot}`).toBeLessThan(0.045)
    }
  })

  it('read the right way round on both sides', () => {
    for (const d of decals) {
      const [u, v, n] = [d.u, d.v, d.normal].map((a) => new THREE.Vector3(...a).normalize())
      // Looking straight at the text, right is u and up is v. That makes u, v and the normal a right-handed set.
      expect(u.clone().cross(v).dot(n)).toBeCloseTo(1, 4)
      if (Math.abs(n.y) < 0.6) expect(v.y, `${d.part} ${d.slot}`).toBeGreaterThan(0.6)
      if (d.single) expect(Math.abs(d.centre[0])).toBeLessThan(0.01)
      else expect(d.centre[0]).toBeGreaterThan(d.part === 'fin' ? 0 : 0.05)
    }
  })

  it('read from the camera on the airbox along the halo, on the nose and on the sidepods', () => {
    const pod = new THREE.Vector3(...podOf(generation === 2022 ? 2025 : 2026))
    const seen = decals.filter((d) => (d.part === 'halo' && d.slot !== 'series') || d.slot === 'crest' && d.part === 'nose' || (d.part === 'pod' && d.right !== undefined))
    expect(seen).toHaveLength(5)
    for (const d of seen) {
      for (const side of d.single ? [1] : [1, -1]) {
        const turn = (a: number[]) => new THREE.Vector3(a[0] * side, a[1], a[2])
        // Its right is the car's right, which is where x falls.
        expect(turn(d.u).multiplyScalar(side).x, `${d.part} ${d.slot}`).toBeLessThan(0)
        expect(turn(d.normal).dot(pod.clone().sub(turn(d.centre))), `${d.part} ${d.slot}`).toBeGreaterThan(0)
      }
    }
  })

  it('stay clear of the race numbers', () => {
    const front = GENERATIONS[generation].wheelbase / 2
    for (const [part, at, half] of [['nose', [0, 0.52, front + 0.24], 0.115], ['cover', [0.12, 0.835, front - 2.44], 0.098]] as const) {
      for (const d of decals.filter((o) => o.part === part)) {
        const from = new THREE.Vector3(...at).sub(new THREE.Vector3(...d.centre))
        const [u, v, n] = [d.u, d.v, d.normal].map((a) => new THREE.Vector3(...a))
        const reach = (axis: THREE.Vector3) => Math.abs(from.dot(axis)) - half * 0.75 * axis.length()
        // On a slope of its own, far off along the car, or beyond the edge of the text. A digit fills three quarters of its box.
        expect(reach(u) > 1 || reach(v) > 1 || (part === 'nose' && Math.abs(n.x) > 0.9), `${part} ${d.slot}`).toBe(true)
      }
    }
  })

  it('show the title in the biggest places, and leave the smallest ones out far away', () => {
    const brands = brandsAt(decals, 'McLaren')
    const { title } = sponsorsOf('McLaren')
    expect(brands.filter((b) => b === title).length).toBeGreaterThanOrEqual(4)
    expect(brands[0]).toBe(title)
    expect(brandsAt(decals, 'Mercedes')[1]).toBe(sponsorsOf('Mercedes').title)
    // Each side of the halo has names of its own, with the badge that every car carries between them.
    const halo = decals.flatMap((d, k) => (d.part === 'halo' && d.slot !== 'series' ? [k] : []))
    const names = ([0, 1] as const).flatMap((side) => halo.map((k) => brandsAt(decals, 'McLaren', side)[k]))
    expect(new Set(names).size).toBe(5)
    expect(names).toContain(BADGE)
    const marks = (level: 0 | 2) => {
      const bake = buildCar(generation, level).getAttribute('bake')
      return new Set(Array.from({ length: bake.count }, (_, i) => bake.getY(i)))
    }
    expect(marks(2).size).toBeLessThan(marks(0).size)
  })

  it('give the shader one test for every place', () => {
    expect(decalShader(decals).match(/^\s+decal\(\d+,/gm)).toHaveLength(decals.length)
  })
})

describe('ink', () => {
  it('can be read on any paint', () => {
    for (const hex of ['#ff8000', '#17181b', '#f2f3f4', '#c8001a', '#00594f', '#ff7fc0', '#1868db', '#00e701', '#ffe600', '#8d9397']) {
      const paint = new THREE.Color(hex)
      const { ink, second } = inksOn(paint, [new THREE.Color('#ffc20e'), new THREE.Color('#0a4bb5')])
      expect(contrast(ink, paint), hex).toBeGreaterThan(2.4)
      expect(contrast(second, paint), hex).toBeGreaterThan(1.9)
    }
  })
})
