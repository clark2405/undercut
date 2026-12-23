# Undercut

Replay a real Formula 1 race in the browser. Every car moves on the track map from its own telemetry, with live gaps, pit stops, tyres and weather.

The first race is the 2024 British Grand Prix at Silverstone, where rain and tyre calls changed the lead five times.

![Undercut showing lap 19 at Silverstone, with Hamilton taking the lead in the rain](docs/screenshot.png)

## What it does

- Plays the full 52 laps at 1× to 60× speed, with a scrubber that shows who led and when it rained
- Jumps to key moments: lead changes, rain, the retirement and the finish
- Shows the running order with the gap to the leader or to the car ahead
- Follows one driver with speed, gear, throttle, brake, lap times and tyre stints

## Run it

```bash
npm install
npm run dev
```

`npm test` runs the tests. `npm run build` writes a static site to `dist/`.

Keyboard: space plays and pauses, left and right arrows skip 10 seconds.

## How it works

```
raw telemetry ──► scripts/build_race.py ──► public/data/*.race + *.json ──► Replay engine ──► React + canvas
   145 MB                                          about 1.1 MB
```

**Data.** The converter resamples 19 cars to 2 Hz, then delta codes and gzips the columns. The browser unpacks the file with `DecompressionStream`, so there is no decoding library.

**Position on the lap.** Distance worked out from speed drifts over a lap. The converter instead projects each car onto a reference line and pins both ends of every lap to the official timing line crossing.

**Gaps.** A gap is the time since the car ahead was at the same point on track. Each car's progress never decreases, so the engine finds that moment with a binary search.

**Rendering.** The map redraws on a canvas every frame, straight from the clock. React components update about six times a second.

## Is it accurate?

The tests compare the engine with the timing feed:

- The finishing order matches the official classification
- The winning margins match: 1.465 s to second, 7.547 s to third
- Every car's position matches at the end of every lap, over 900 checks. One rule differs: the feed still ranks a car on the lap it retires, and the replay drops it straight away

Known limits: positions between samples are interpolated, and rain comes from a weather station that reports once a minute.

## Add another race

```bash
git clone --depth 1 https://github.com/TracingInsights/2024
pip install numpy
python scripts/build_race.py "2024/Italian Grand Prix/Race" public/data/monza-2024
```

Then change the race id in `src/App.tsx`. The converter has only been checked on Silverstone so far. Races with red flags or safety cars may need extra handling.

## Ideas for v2

- Strategy simulator: what if they had pitted a lap earlier?
- Race picker
- Head to head lap comparison

## Credits

Telemetry from [TracingInsights](https://github.com/TracingInsights/2024), MIT licensed (see `public/data/LICENSE`). Unofficial fan project, not connected with Formula 1 or any team.
