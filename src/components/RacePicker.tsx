import type { RaceSummary } from '../engine/types'

export function RacePicker({ races, current, onPick }: {
  races: RaceSummary[]
  current: RaceSummary
  onPick: (id: string) => void
}) {
  const seasons = [...new Set(races.map((r) => r.season))].sort((a, b) => b - a)
  const inSeason = (season: number) => races.filter((r) => r.season === season)

  const changeSeason = (season: number) => {
    // Stay at the same circuit when the other season went there too.
    const options = inSeason(season)
    const same = options.find((r) => r.circuit === current.circuit)
    onPick((same ?? options[options.length - 1]).id)
  }

  return (
    <header className="top">
      <b>Undercut</b>
      <select id="season" aria-label="Season" value={current.season} onChange={(e) => changeSeason(Number(e.target.value))}>
        {seasons.map((s) => <option key={s}>{s}</option>)}
      </select>
      <select id="race" aria-label="Race" value={current.id} onChange={(e) => onPick(e.target.value)}>
        {inSeason(current.season).map((r) => (
          <option key={r.id} value={r.id}>{r.round}. {r.race.replace('Grand Prix', 'GP')}</option>
        ))}
      </select>
    </header>
  )
}
