"""Add what lies round each circuit to public/data/circuits: real hills, colours, skyline, roads and landmarks.

    pip install numpy shapely scipy pillow
    python scripts/build_surroundings.py <f1-circuits> scenery.pkl land.pkl public/data [circuit ...]

Runs after build_circuits.py. scenery.pkl comes from fetch_scenery.py and land.pkl from
fetch_land.py. Writes two files per circuit, in the same frame as the circuit file:

    <circuit>.far.json   heights on a grid, buildings further out, roads, landmarks
    <circuit>.webp       the land from above, north of the frame at the top
"""
import json, os, pickle, re, sys
import numpy as np
import shapely
from PIL import Image
from scipy import ndimage
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import substring
from build_circuits import CIRCUITS, HEIGHT, lay_over, pieces

HALF = 3000  # metres from the middle of the map to its edge
GRID = 121  # points along one side of the height grid, 50 m apart
PICTURE = 1000  # pixels along one side, 6 m each
CITY = {"Monte Carlo", "Baku", "Singapore", "Las Vegas", "Jeddah", "Madring", "Miami", "Melbourne", "Mexico City", "Interlagos"}
ROADS = {"motorway": 22, "trunk": 16, "primary": 13, "secondary": 11, "tertiary": 9, "residential": 7, "unclassified": 7}

BRIDGES = {"footway": 4, "pedestrian": 6, "steps": 3, "path": 4, "cycleway": 4, "motorway": 16, "trunk": 16, "primary": 14}

# circuit: (shape, name in the map data, height in metres if the map lacks it)
LANDMARKS = {
    "Las Vegas": [("sphere", "Sphere", 112), ("eiffel", "Eiffel Tower", 165), ("wheel", "High Roller", 168), ("campanile", "The Campanile", 96),
                  ("needle", "Stratosphere Tower", 350), ("arc", "Arc de Triomphe", 25), ("fountains", "Fountains of Bellagio", 0)],
    "Monte Carlo": [("palace", "Palais princier de Monaco", 20), ("museum", "Musée Océanographique", 40), ("chapel", "Chapelle Sainte-Dévote", 14),
                    ("casino", "Casino de Monte-Carlo", 24)],
    "Singapore": [("skypark", "SkyPark", 207), ("wheel", "Singapore Flyer", 165), ("durian", "Esplanade Concert Hall", 35), ("durian", "Esplanade Theatre", 35),
                  ("lotus", "ArtScience Museum", 60), ("merlion", "Merlion Fountain", 9), ("dome", "Old Supreme Court", 40)],
    "Baku": [("flames", "Flame Towers", 182), ("maiden", "Qız Qalası", 29), ("palace", "Hökumət Evi", 64), ("carpet", "Azərbaycan Xalçası Muzeyi", 24)],
    "Yas Marina Circuit": [("shell", "W Abu Dhabi - Yas Island", 45), ("redroof", "Ferrari World", 45)],
    "Suzuka": [("wheel", "観覧車", 50)],
    "Montreal": [("geodesic", "Biosphère", 62), ("habitat", "Habitat '67", 34), ("cantilever", "Pont Jacques-Cartier", 105), ("casino2", "Casino de Montréal", 40)],
    "Mexico City": [("copper", "Palacio de los Deportes", 38)],
    "Miami": [("stadium", "Hard Rock Stadium", 48)],
    "Spielberg": [("bull", "Der Bulle vom Spielberg", 17)],
    "Sakhir": [("sakhir", "Sakhir Tower", 60)],
    "Austin": [("cota", "COTA Tower", 77), ("shell2", "Germania Insurance Amphitheater", 21)],
    "Melbourne": [("eureka", "Eureka Tower", 297), ("spire", "Australia 108", 317), ("shrine", "Shrine of Remembrance", 45)],
}


def name(f):
    return (f.get("names") or {}).get("primary") or ""


def tall(f, area):
    if f.get("height"):
        return float(f["height"])
    if f.get("num_floors"):
        return f["num_floors"] * 3.3
    return float(HEIGHT.get(f.get("class"), 6 + min(area / 400, 6)))


def ring(g):
    return [int(round(v * 10)) for xy in g.exterior.coords[:-1] for v in xy]


def frame(maps, geo_id, line):
    """Maps longitude and latitude to the metres of the circuit file, and back."""
    lonlat = np.array(json.load(open(f"{maps}/circuits/{geo_id}.geojson"))["features"][0]["geometry"]["coordinates"], float)[:, :2]
    origin = lonlat.mean(0)
    metres = np.array([111320 * np.cos(np.radians(origin[1])), 111320 * (1 - 0.0034 * np.cos(np.radians(2 * origin[1])))])
    _, _, (turn, k, move) = lay_over((lonlat - origin) * metres, line)
    m = k * turn * metres
    return m, move - m @ origin


def build(circuit, maps, features, land, data):
    slug = re.sub("[^a-z0-9]+", "-", circuit.lower()).strip("-")
    path = f"{data}/circuits/{slug}"
    home = json.load(open(path + ".json", encoding="utf-8"))
    line = np.array(home["track"], float) / 10
    m, shift = frame(maps, CIRCUITS[circuit][0], line)
    place = lambda g: affinity.affine_transform(g, [m[0, 0], m[0, 1], m[1, 0], m[1, 1], *shift])
    middle = np.round((line.min(0) + line.max(0)) / 2)
    loop = LineString(np.vstack([line, line[:1]]))

    # Heights and colours, read off at every point of an even grid.
    back = np.linalg.inv(m)
    x0, y0, x1, y1 = land["box"]
    high = land["high"]
    size = high.shape[0]

    def pixels(points):
        lonlat = (points - shift) @ back.T
        return np.array([(y1 - lonlat[:, 1]) / (y1 - y0) * size - 0.5, (lonlat[:, 0] - x0) / (x1 - x0) * size - 0.5])

    # The satellite measured roofs and treetops. Taking the lowest nearby ground removes most of them.
    reach = 13 if circuit in CITY else 7
    ground = ndimage.gaussian_filter(ndimage.grey_opening(ndimage.median_filter(high, 3), reach), reach / 3)
    side = np.linspace(-HALF, HALF, GRID)
    gx, gy = np.meshgrid(middle[0] + side, middle[1] - side)
    grid = ndimage.map_coordinates(ground, pixels(np.c_[gx.ravel(), gy.ravel()]), order=1, mode="nearest").reshape(GRID, GRID)
    under = ndimage.map_coordinates(ground, pixels(line), order=1, mode="nearest")
    level = float(np.median(under - np.array(home["z"])))
    fit = float(np.std(under - np.array(home["z"]) - level))
    grid = grid - level

    side = (np.arange(PICTURE) + 0.5) / PICTURE * 2 * HALF - HALF
    px, py = np.meshgrid(middle[0] + side, middle[1] - side)
    at = pixels(np.c_[px.ravel(), py.ravel()])
    picture = np.stack([ndimage.map_coordinates(land["colour"][:, :, c].astype(float), at, order=1, mode="nearest").reshape(PICTURE, PICTURE) for c in range(3)], -1)
    Image.fromarray(picture.clip(0, 255).astype(np.uint8)).save(path + ".webp", quality=62, method=6)

    # Landmarks first, so that no plain block is put in the same place.
    shapes = []
    for f in features:
        g = place(shapely.from_wkb(f["geometry"]))
        shapes.append((f, g if g.is_valid else shapely.make_valid(g)))
    marks, taken = [], []
    for kind, want, metres in LANDMARKS.get(circuit, []):
        found = [(f, g) for f, g in shapes if name(f) == want and f["type"] != "segment" and f.get("class") not in ("bus_stop", "bicycle_rental", "parking_entrance", "fence")]
        if not found:
            found = [(f, g) for f, g in shapes if name(f) == want]
        if not found:
            print(f"  {circuit}: no {want}")
            continue
        order = {"building": 0, "building_part": 1, "infrastructure": 2, "water": 0, "land_use": 3, "place": 5}
        f, g = min(found, key=lambda q: (order.get(q[0]["type"], 4), -q[1].area))
        outline = max(pieces(g), key=lambda p: p.area).simplify(0.6) if g.area > 1 else None
        spot = g.centroid
        marks.append(dict(kind=kind, x=int(round(spot.x * 10)), y=int(round(spot.y * 10)), h=float(f.get("height") or 0) if (f.get("height") or 0) > metres * 0.6 else metres,
                          **({"p": ring(outline)} if outline is not None else {}),
                          **({"line": [int(round(v * 10)) for xy in g.coords for v in xy]} if g.geom_type == "LineString" else {})))
        if outline is not None and f["type"] in ("building", "building_part"):
            taken.append(outline)
    taken = shapely.union_all(taken) if taken else Polygon()

    # Buildings the circuit file leaves out: everything past 160 m that is big enough to see.
    reachable = loop.buffer(160)
    parts = {}
    for f, g in shapes:
        if f["type"] == "building_part" and f.get("building_id") and f.get("height"):
            parts.setdefault(f["building_id"], []).append((f, g))
    far, seen = [], 0
    for f, g in shapes:
        if f["type"] != "building" or g.area < 60 or g.intersects(reachable):
            continue
        away = g.distance(loop)
        c = g.centroid
        if max(abs(c.x - middle[0]), abs(c.y - middle[1])) > HALF - 30 or taken.intersects(g.buffer(-1)):
            continue
        split = [(q, s) for q, s in parts.get(f["id"], []) if s.area > 40]
        for q, s in split if len(split) > 1 else [(f, g)]:
            h = tall(q, s.area)
            wide = np.sqrt(s.area)
            # How much of the view it fills, seen from the nearest bit of track.
            score = h * min(wide, 80) / max(away, 60) ** 2
            if h / max(away, 60) < 0.008:
                continue
            for p in pieces(s.simplify(1.0 if away < 500 else 2.5)):
                if p.area > 50:
                    far.append((score, dict(p=ring(p), h=round(min(h, 450), 1), **({"b": round(float(q["min_height"]), 1)} if (q.get("min_height") or 0) > 2 else {}))))
        seen += 1
    far = [b for _, b in sorted(far, key=lambda q: -q[0])[:1400]]

    # The sea and everything else that is wet, as far as the map goes.
    square = shapely.box(*(middle - HALF), *(middle + HALF))
    wet = shapely.union_all([g for f, g in shapes if f["type"] == "water" and g.area > 150 and f.get("class") not in ("swimming_pool", "fountain", "wastewater")])
    pools = [g for f, g in shapes if f["type"] == "water" and f.get("class") == "swimming_pool" and g.area > 250 and g.distance(loop) < 400]
    water = [p for p in pieces(wet.buffer(1).intersection(square).buffer(-1).simplify(1.5)) if p.area > 150]

    roads = []
    wide = loop.buffer(700)
    clear = loop.buffer(14)
    for f, g in shapes:
        if f["type"] != "segment" or f.get("class") not in ROADS or not g.intersects(wide):
            continue
        rest = g.intersection(wide).difference(clear).simplify(1.5)
        for part in getattr(rest, "geoms", [rest]):
            if part.geom_type == "LineString" and part.length > 25:
                roads.append([ROADS[f["class"]], *[int(round(v * 10)) for xy in part.coords for v in xy]])

    # Bridges over the track. Two ways side by side on one bridge become one, as wide as the wider.
    over = []
    for f, g in shapes:
        if f["type"] != "segment" or g.geom_type != "LineString":
            continue
        for flag in f.get("road_flags") or []:
            if "is_bridge" not in flag["values"]:
                continue
            a, b = flag["between"] or (0, 1)
            deck = substring(g, a, b, normalized=True)
            meets = deck.intersection(loop)
            if meets.is_empty or deck.length < 12:
                continue
            spot = meets.centroid
            near = deck.intersection(spot.buffer(130))
            near = min(getattr(near, "geoms", [near]), key=lambda q: q.distance(spot)).simplify(0.7)
            over.append((BRIDGES.get(f.get("class"), 8), near, spot))
    bridges, used = [], []
    for wide, deck, spot in sorted(over, key=lambda q: (-q[0], -q[1].length)):
        if all(spot.distance(p) > 13 for p in used):
            used.append(spot)
            bridges.append([wide, *[int(round(v * 10)) for xy in deck.coords for v in xy]])

    out = dict(middle=[int(v * 10) for v in middle], half=HALF, grid=GRID, heights=np.round(grid * 10).astype(int).ravel().tolist(),
               buildings=far, roads=roads, landmarks=marks,
               water=[ring(p) for p in water], bridges=bridges, pools=[ring(p) for g in pools for p in pieces(g.simplify(0.4))])
    json.dump(out, open(path + ".far.json", "w", encoding="utf-8"), separators=(",", ":"))
    print(f"{slug:20s} land {grid.min():5.0f} to {grid.max():5.0f} m, fits the track to {fit:4.1f} m  buildings {len(far):4d} of {seen}  roads {len(roads):4d}  "
          f"landmarks {len(marks)}  water {len(water)} {sum(p.area for p in water) / 36e6:.0%}  pools {len(pools)}  bridges {len(bridges)}  {os.path.getsize(path + '.far.json') // 1024} KB + {os.path.getsize(path + '.webp') // 1024} KB", flush=True)


def main(maps, scenery_file, land_file, data, *only):
    features = pickle.load(open(scenery_file, "rb"))
    land = pickle.load(open(land_file, "rb"))
    for circuit in only or CIRCUITS:
        geo_id = CIRCUITS[circuit][0]
        if geo_id in land:
            build(circuit, maps, features[geo_id], land[geo_id], data)


if __name__ == "__main__":
    main(*sys.argv[1:])
