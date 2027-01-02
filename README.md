# Undercut

Replay a real Formula 1 race in the browser. Every car moves from its own telemetry, on a map or in 3D, with live gaps, pit stops, tyres and weather.

It covers all 71 Grands Prix from 2024 to 2026.

**[Open the live site](https://clark2405.github.io/undercut/)**

![Following Piastri round Spa in the 3D chase view, with the running order, map and telemetry at the sides](docs/chase.jpg)

## What it does

- Opens at the motorhomes of the circuit you pick. The start is filmed as on television: from behind the grid, head-on through a long lens as the five lights count down with sound, then from high up at turn one. A small screen shows it again from other angles once the race is under way
- Plays any race at 1× to 60× speed, with a scrubber that shows who led, when it rained and when the safety car was out
- Shows the race in 3D from TV, chase, onboard and helicopter cameras
- Has sound: engines that follow each car's revs and gears, the crowd, rain and wheel guns. It comes on when you press Start race, and one press or M turns it off
- Plays every pit stop with the crew changing the tyres, and jumps straight to any of them
- Jumps to key moments: lead changes, rain, safety cars, red flags, retirements and the finish
- Shows the running order with the gap to the leader or to the car ahead
- Follows one driver with speed, gear, throttle, brake, lap times and tyre stints
- Shows the battery of 2026 cars: how full it is, when it drives the car, when it charges and when overtake mode is on. The rear light flashes while a car charges
- Compares any two laps by two drivers, with speed and time gap at every point on the track
- Rebuilds each circuit with its real hills, coast and streets, and landmarks such as the casino and tunnel of Monaco or the Sphere in Las Vegas
- Draws a map of each circuit, with the track coloured by height. Sectors and corner names can be switched on
- Gives every race its own link, such as `#2024-british`

![A Mercedes pit stop at the 2026 Chinese Grand Prix](docs/pit-stop.jpg)

![The map of Silverstone, with the track coloured by height](docs/screenshot.jpg)

![Comparing the best laps of Hamilton and Verstappen, with speed and time gap round the lap](docs/comparison.jpg)

## Run it

```bash
npm install
npm run dev
```

`npm test` runs the tests. `npm run build` writes a static site to `dist/`.

Keyboard: space plays and pauses, left and right arrows skip 10 seconds. V changes the view. W and S follow the car ahead or behind. M turns the sound on and off.

## How it works

```
raw telemetry ──► scripts/build_race.py ──► public/data/<race> ──► Replay engine ──► React + canvas + three.js
about 145 MB                                 about 0.9 MB
 per race                                       per race
```

**Data.** The converter resamples every car to 2 Hz, stores second differences and gzips the columns. The browser unpacks the file with `DecompressionStream`, so there is no decoding library. Only the race you open is downloaded.

**Position on the lap.** Every source has its faults: distance worked out from speed drifts, GPS jumps or freezes, and either can go missing for a while. The converter finds the one path that fits all of them best. It weighs speed against GPS, drops stretches where a signal is frozen or late, and ties every lap to the official times at the start, the two sector lines and the finish.

**Gaps.** A gap is the time since the car ahead was at the same point on track. Each car's progress never decreases, so the engine finds that moment with a binary search.

**Lap comparison.** Both laps are measured at the same 400 points around the track, so the time gap between them ends on the exact difference between the official lap times. Lap 1 and laps cut by a red flag are left out.

**Red flags.** The replay skips the part of a stoppage when no car is moving.

**Circuit maps.** The centre line and height come from the cars' own GPS, and the road width from surveyed data where it exists. Buildings, grandstands, water, woods and gravel come from OpenStreetMap through Overture Maps. `scripts/fetch_scenery.py`, `build_circuits.py` and `label_circuits.py` make the files in `public/data/circuits`.

**3D view.** The road, land and buildings are built from the same circuit files with three.js, and close-up textures are drawn by code when a race opens. For 3 km around the circuit, heights come from the Copernicus elevation model and ground colours from Sentinel-2 satellite pictures (`fetch_land.py` and `build_surroundings.py`). Landmarks stand on their place in the map data where it names them, and are built from simple shapes. The 3D code loads only when a 3D view is picked. Cars follow the rules of their season, with each team's colours and the special liveries of single races.

**Side by side.** GPS is off by a few metres, too much to tell which side of the road a car was on. In 3D, cars therefore follow a racing line worked out from the shape of the road, and make room for each other when they run close. The timing can jump by a few metres from one mark to the next, so from moment to moment they move at the speed their own sensor gives. `scripts/build_traffic.mjs` works this out once per race, and the result is a small file next to the race.

**Sound.** Every sound is made by code in the browser with Web Audio, and none is a recording. Revs come from speed and gear, using ratios measured from the telemetry, so 2026 cars sound different from earlier ones.

**Battery.** The feed has no battery data, so for 2026 it is estimated. The engine gives about 400 kW and the electric motor up to 350 kW. How fast a car gains speed at a given throttle shows how much the motor must have added or taken away. Each car's drag is not known, so it is set to make the battery half full on average. The rules set the limits: 4 MJ of storage, 8.5 MJ charged per lap (9 MJ with overtake mode), and power that fades above 290 km/h. Overtake mode needs a gap of one second or less at the end of the lap before.

**Pit stops.** The time a car stands still comes from its telemetry, to about half a second. The crew's movements are fitted to that time.

**Rendering.** The map redraws on a canvas every frame, straight from the clock. React components update about six times a second.

## Is it accurate?

`npm test` checks every race against the timing feed: each car's position at the end of each lap. Out of 79,973 checks, 99.9% agree. Most of the rest are cars crossing the line within hundredths of a second of each other.

For the 2024 British Grand Prix it also checks the finishing order and the winning margins, 1.465 s and 7.547 s.

Known limits:

- It shows the order on the road. Time penalties and disqualifications decided after the finish are not applied
- Positions between samples are interpolated
- In the 2026 Bahrain Grand Prix, held in Malaysia, the feed ends every lap of 21 cars 19.6 seconds early. The converter corrects them from their sector times. The last 20 seconds of telemetry are missing, so they repeat the lap before
- GPS for the 2026 Monaco and Hungarian races is too broken to use. They borrow the 2025 track, and cars are placed from speed and sector times. The speeds from Hungary are unusable too, so that race shows the usual speeds, gears and pedals of 2025. The app says so on those races
- The battery of 2026 cars is an estimate, not team data. It leaves out hills, wind and slipstream, and uses the same limits at every circuit. It is not shown for Hungary, as the speeds there are from 2025
- Lap comparisons use two samples a second, so tiny differences inside a corner are not reliable
- Corner names were checked against published guides, not the official circuit maps. Corners without an established name show only a number
- Which side of the road a car takes in 3D is a guess, and cars in a tight pack can still touch now and then
- Cars line up in evenly spaced grid places. Where the feed does not show who started where (2026 China, Monaco, Hungary and Bahrain), the order comes from the first sector of lap 1
- The circuits are not exact copies. Fourteen are rebuilt from photos so far: Shanghai, Melbourne, Suzuka, Baku, Austin, Monaco, Montreal, the Red Bull Ring, Silverstone, Spa, the Hungaroring, Zandvoort, Miami and Yas Marina. Monza and Imola have a first rebuilt version that may still miss some details. At the others, landmarks are simplified, and some that the map data does not name were placed by eye
- Road widths are typical values at circuits without a survey, and some grandstands are missing
- Liveries follow published descriptions and are not exact copies. The sponsors on the cars are made up
- Cars can jump a few metres in the pit lane at some tracks, most at the 2026 Chinese and the Mexico City races
- Rain comes from a weather station that reports about once a minute

## Add a race

```bash
git clone --depth 1 https://github.com/TracingInsights/2026
pip install numpy scipy
python scripts/build_race.py "2026/Italian Grand Prix/Race" public/data 2026-italian
python scripts/build_index.py
node scripts/build_traffic.mjs 2026-italian
```

If a race has broken GPS, add the id of another race at the same circuit as a fourth argument, such as `2025-monaco`.

## Ideas for v2

- Strategy simulator: what if they had pitted a lap earlier?

## Credits

Made with the help of [Claude](https://claude.com/claude-code).

Telemetry from [TracingInsights](https://github.com/TracingInsights), MIT licensed (see `public/data/LICENSE`). Circuit surroundings © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), Open Database License, through [Overture Maps](https://overturemaps.org). Land heights © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under Copernicus by the European Union and ESA. Ground colours contain modified Copernicus Sentinel data 2024-2025, and the woods round Spa, Monza and Imola are traced from the same pictures. The ground and trees right beside the track at Silverstone are traced from a [Planet Labs SkySat picture](https://commons.wikimedia.org/wiki/File:Silverstone_Circuit,_July_2,_2018_SkySat.jpg), CC BY-SA 4.0, at Suzuka from [another](https://commons.wikimedia.org/wiki/File:Suzuka_International_Racing_Course,_July_10,_2018_SkySat_%28cropped%29.jpg), CC BY-SA 4.0, at Austin from [a third](https://commons.wikimedia.org/wiki/File:Circuit_of_the_Americas,_April_22,_2018_SkySat.jpg), CC BY-SA 4.0, at Montreal from [a fourth](https://commons.wikimedia.org/wiki/File:Circuit_Gilles-Villeneuve,_May_29,_2018_SkySat.jpg), CC BY-SA 4.0, at Singapore from [a fifth](https://commons.wikimedia.org/wiki/File:Marina_Bay_Street_Circuit,_May_8,_2018_SkySat_%28cropped%29.jpg), CC BY-SA 4.0, and at Sakhir from [a sixth](https://commons.wikimedia.org/wiki/File:Bahrain_International_Circuit,_November_2,_2017_SkySat_%28rotated%29.jpg), CC BY-SA 4.0. At Sepang they are traced from a [picture by CK Tan](https://commons.wikimedia.org/wiki/File:Bird-eye_view_of_Sepang_F1_Circuit_-_panoramio.jpg), CC BY 3.0. Places at the Hungaroring and the Red Bull Ring were measured on [two](https://commons.wikimedia.org/wiki/File:Hungaroring,_April_28,_2018_SkySat.jpg) [more](https://commons.wikimedia.org/wiki/File:Red_Bull_Ring,_April_18,_2018_SkySat.jpg) of them, CC BY-SA 4.0. Track surveys from [TUMFTM](https://github.com/TUMFTM/racetrack-database) and outlines from [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits). Details are in `public/data/circuits/LICENSE.md`.

Unofficial fan project, not connected with Formula 1 or any team. The sponsor names on the cars are invented, and any likeness to a real brand is unintended.
