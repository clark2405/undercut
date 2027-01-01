# Where the circuit files come from

These files combine several open datasets. They are a derivative database, so the scenery stays under the Open Database License.

- **Scenery** (stands, buildings, trees, woods, water, gravel, paving): © OpenStreetMap contributors, by way of the Overture Maps Foundation. Available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Building shapes and heights in Overture also include data from Microsoft, Google and Esri Community Maps. See [Overture attribution](https://docs.overturemaps.org/attribution/).
- **Surveyed centre lines and widths**: [TUMFTM/racetrack-database](https://github.com/TUMFTM/racetrack-database), Technical University of Munich, LGPL-3.0. Files marked `"widths": "measured"` use it.
- **Height, and the line where there is no survey**: [TracingInsights](https://github.com/TracingInsights), MIT.
- **Land heights in the `.far.json` files**: Copernicus DEM GLO-30, © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under Copernicus by the European Union and ESA; all rights reserved. Where it has gaps, [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/).
- **Ground colours in the `.webp` files**: contain modified Copernicus Sentinel data 2024-2025, by way of [Sentinel-2 Cloud-Optimized GeoTIFFs](https://registry.opendata.aws/sentinel-2-l2a-cogs/).
- **Ground and single trees beside the track at Silverstone** (`src/three/circuits/silverstone-land.ts`): traced from "Silverstone Circuit, July 2, 2018 SkySat" by [Planet Labs, Inc.](https://commons.wikimedia.org/wiki/File:Silverstone_Circuit,_July_2,_2018_SkySat.jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). That file stays under the same licence.
- **Ground and single trees beside the track at Suzuka** (`src/three/circuits/suzuka-land.ts`): traced from "Suzuka International Racing Course, July 10, 2018 SkySat (cropped)" by [Planet Labs, Inc.](https://commons.wikimedia.org/wiki/File:Suzuka_International_Racing_Course,_July_10,_2018_SkySat_%28cropped%29.jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). That file stays under the same licence.
- **Ground and single trees beside the track at Austin** (`src/three/circuits/austin-land.ts`): traced from "Circuit of the Americas, April 22, 2018 SkySat" by [Planet Labs, Inc.](https://commons.wikimedia.org/wiki/File:Circuit_of_the_Americas,_April_22,_2018_SkySat.jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). That file stays under the same licence.
- **Position on the globe**: [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits), MIT.
- **Corner names**: public sources listed per circuit in `scripts/corner_names.json`. Corners with no established name, or where sources disagree, show only a number.

`scripts/fetch_scenery.py`, `scripts/build_circuits.py` and `scripts/label_circuits.py` rebuild the maps, and `scripts/fetch_land.py` and `scripts/build_surroundings.py` the land around them.
