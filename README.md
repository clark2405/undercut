# Undercut

Replay a real Formula 1 race in the browser. Every car moves on the track map from its own telemetry, with live gaps, pit stops, tyres and weather.

It covers 70 of the 71 Grands Prix from 2024 to 2026.

**[Open the live site](https://clark2405.github.io/undercut/)**

![Undercut showing lap 19 at Silverstone, with Hamilton taking the lead in the rain](docs/screenshot.png)

## What it does

- Plays any race at 1× to 60× speed, with a scrubber that shows who led, when it rained and when the safety car was out
- Jumps to key moments: lead changes, rain, safety cars, red flags, retirements and the finish
- Shows the running order with the gap to the leader or to the car ahead
- Follows one driver with speed, gear, throttle, brake, lap times and tyre stints
- Compares any two laps by two drivers, with speed and time gap at every point on the track
- Gives every race its own link, such as `#2024-british`

![Comparing the best laps of Hamilton and Verstappen, with speed and time gap round the lap](docs/comparison.png)

## Run it

```bash
npm install
npm run dev
```

`npm test` runs the tests. `npm run build` writes a static site to `dist/`.

Keyboard: space plays and pauses, left and right arrows skip 10 seconds.

## How it works

```
raw telemetry ──► scripts/build_race.py ──► public/data/<race> ──► Replay engine ──► React + canvas
about 145 MB                                 about 0.9 MB
 per race                                       per race
```

**Data.** The converter resamples every car to 2 Hz, stores second differences and gzips the columns. The browser unpacks the file with `DecompressionStream`, so there is no decoding library. Only the race you open is downloaded.

**Position on the lap.** Distance worked out from speed drifts over a lap. The converter instead projects each car onto a reference line, then pins every lap to four official times: the start, the two sector lines and the finish. Without the sector times, cars running nose to tail kept swapping places by mistake.

**Gaps.** A gap is the time since the car ahead was at the same point on track. Each car's progress never decreases, so the engine finds that moment with a binary search.

**Lap comparison.** Both laps are measured at the same 400 points around the track, so the time gap between them ends on the exact difference between the official lap times. Lap 1 and laps cut by a red flag are left out.

**Red flags.** The replay skips the part of a stoppage when no car is moving.

**Rendering.** The map redraws on a canvas every frame, straight from the clock. React components update about six times a second.

## Is it accurate?

`npm test` checks every race against the timing feed: each car's position at the end of each lap. Out of 78,831 checks, 99.9% agree. Most of the rest are cars crossing the line within hundredths of a second of each other.

For the 2024 British Grand Prix it also checks the finishing order and the winning margins, 1.465 s and 7.547 s.

Known limits:

- It shows the order on the road. Time penalties and disqualifications decided after the finish are not applied
- Positions between samples are interpolated
- The 2026 Bahrain Grand Prix is left out, because the lap times and positions in its feed contradict each other
- GPS for the 2026 Monaco and Hungarian races is too broken to use. They borrow the 2025 track, and cars are placed from speed and sector times. The app says so on those races
- Lap comparisons use two samples a second, so tiny differences inside a corner are not reliable
- Rain comes from a weather station that reports about once a minute

## Add a race

```bash
git clone --depth 1 https://github.com/TracingInsights/2026
pip install numpy
python scripts/build_race.py "2026/Italian Grand Prix/Race" public/data 2026-italian
python scripts/build_index.py
```

If a race has broken GPS, add the id of another race at the same circuit as a fourth argument, such as `2025-monaco`.

## Ideas for v2

- Strategy simulator: what if they had pitted a lap earlier?

## Credits

Made with the help of [Claude](https://claude.com/claude-code).

Telemetry from [TracingInsights](https://github.com/TracingInsights), MIT licensed (see `public/data/LICENSE`). Unofficial fan project, not connected with Formula 1 or any team.
