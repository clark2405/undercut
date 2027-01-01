import type { Design } from './car-livery'
import { ONE_OFFS_24 } from './car-one-offs-2024'
import { ONE_OFFS_25 } from './car-one-offs-2025'
import { DESIGNS_24 } from './car-sheets-2024'
import { DESIGNS_25 } from './car-sheets-2025'
import { DESIGNS_26, ONE_OFFS_26 } from './car-sheets-2026'
import { specialFor } from './liveries'

/**
 * What is painted on each team's car. Lines, blocks and the place, size and colour of the names follow photos
 * taken from the side, from in front and from above. The names and marks are the made-up ones of car-brands.ts,
 * and where a real car wears an emblem there is a plain shape of that size and colour instead.
 *
 * Places are [metres behind the front axle, metres above the road], see car-livery.ts.
 */

const DESIGNS: Record<string, Record<string, Design>> = { 2024: DESIGNS_24, 2025: DESIGNS_25, 2026: DESIGNS_26 }

/** One-off designs, by race and team. */
const ONE_OFFS: Record<string, Record<string, Design>> = { ...ONE_OFFS_24, ...ONE_OFFS_25, ...ONE_OFFS_26 }

/** The drawn livery of a driver's car in a race, if there is one. The others keep the plain areas of colour from liveries.ts. */
export function designFor(raceId: string, driver: { team: string; code: string }): Design | undefined {
  return specialFor(raceId, driver) ? ONE_OFFS[raceId]?.[driver.team] : DESIGNS[raceId.slice(0, 4)]?.[driver.team]
}
