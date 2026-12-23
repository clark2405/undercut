"""Build public/data/circuits/<circuit>.json, the real shape of each circuit for the 3D view.

    pip install numpy shapely
    python scripts/build_circuits.py <telemetry> <racetrack-database> <f1-circuits> scenery.pkl public/data [circuit ...]

<telemetry> holds one folder per season, clones of github.com/TracingInsights/<season>.
scenery.pkl comes from fetch_scenery.py. Each part has the best source there is:

    height   the cars' own GPS height, median of many laps
    line     the surveyed centre line from TUM's racetrack-database where the layout still
             matches, otherwise the median of many laps
    width    the same survey; circuits it lacks get a typical width, marked as such
    scenery  OpenStreetMap by way of Overture Maps: stands, buildings, trees, water, gravel

Everything is in the telemetry's frame: x and y in decimetres. Point i of `track` is where
a car is after i/len(track) of a lap.
"""
import glob, json, os, pickle, re, sys
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, MultiPolygon, Polygon, box

N = 800
LAPS = ("18", "24")
# circuit name in the race files: (f1-circuits id, racetrack-database file, typical width in metres)
CIRCUITS = {
    "Sakhir": ("bh-2002", "Sakhir", 0), "Jeddah": ("sa-2021", None, 12), "Melbourne": ("au-1953", "Melbourne", 0),
    "Suzuka": ("jp-1962", "Suzuka", 0), "Shanghai": ("cn-2004", "Shanghai", 0), "Miami": ("us-2022", None, 12),
    "Imola": ("it-1953", None, 11), "Monte Carlo": ("mc-1929", None, 10), "Montreal": ("ca-1978", "Montreal", 0),
    "Catalunya": ("es-1991", "Catalunya", 0), "Spielberg": ("at-1969", "Spielberg", 0),
    "Silverstone": ("gb-1948", "Silverstone", 0), "Hungaroring": ("hu-1986", "Budapest", 0),
    "Spa-Francorchamps": ("be-1925", "Spa", 0), "Zandvoort": ("nl-1948", "Zandvoort", 0), "Monza": ("it-1922", "Monza", 0),
    "Baku": ("az-2016", None, 11), "Singapore": ("sg-2008", None, 11), "Austin": ("us-2012", "Austin", 0),
    "Mexico City": ("mx-1962", "MexicoCity", 0), "Interlagos": ("br-1940", "SaoPaulo", 0), "Las Vegas": ("us-2023", None, 13),
    "Lusail": ("qa-2004", None, 12), "Yas Marina Circuit": ("ae-2009", "YasMarina", 0), "Madring": ("es-2026", None, 12), "Sepang": ("my-1999", "Sepang", 0),
}
HEIGHT = dict(house=7, residential=9, apartments=16, terrace=8, hotel=30, garage=3, garages=3, shed=3, roof=5, carport=3, retail=7)


def resample(points, n):
    p = np.asarray(points, float)
    if np.hypot(*(p[0] - p[-1])[:2]) > 1e-6:
        p = np.vstack([p, p[:1]])
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]
    u = np.linspace(0, s[-1], n, endpoint=False)
    return np.c_[tuple(np.interp(u, s, p[:, k]) for k in range(p.shape[1]))]


def smooth(v, sigma):
    """Gaussian blur round a closed loop."""
    k = np.arange(-int(sigma * 4), int(sigma * 4) + 1)
    w = np.exp(-0.5 * (k / sigma) ** 2)
    return sum(np.roll(v, i, axis=0) * wi for i, wi in zip(k, w / w.sum()))


def rigid(a, b, scale):
    """The turn, scale and shift that best lay points a on points b."""
    ma, mb = a.mean(0), b.mean(0)
    u, s, vt = np.linalg.svd((a - ma).T @ (b - mb))
    sign = np.array([1, np.sign(np.linalg.det(vt.T @ u.T))])
    turn = vt.T @ np.diag(sign) @ u.T
    k = (s * sign).sum() / ((a - ma) ** 2).sum() if scale else 1.0
    return turn, k, mb - k * turn @ ma


def lay_over(loop, target):
    """Fit one drawing of a circuit onto another. Returns the mapping and whether it runs backwards."""
    a, b = resample(loop[:, :2], 400), resample(target, 400)
    best = None
    for back in (False, True):
        src = a[::-1] if back else a
        for shift in range(0, 400, 2):
            dst = np.roll(b, shift, axis=0)
            turn, k, move = rigid(src, dst, False)
            err = np.median(np.hypot(*(src @ turn.T + move - dst).T))
            if best is None or err < best[0]:
                best = err, turn, k, move, back
    _, turn, k, move, back = best
    fine = resample(target, 3200)
    for _ in range(40):
        m = k * a @ turn.T + move
        d = np.hypot(m[:, None, 0] - fine[:, 0], m[:, None, 1] - fine[:, 1])
        near = d.min(1) <= max(np.quantile(d.min(1), 0.8), 2)
        turn, k, move = rigid(a[near], fine[d.argmin(1)[near]], True)
    return (lambda p: k * np.asarray(p)[:, :2] @ turn.T + move), back, (turn, k, move)


def laps_line(folder, track):
    """Position and height all round the lap in metres, the median of several drivers' laps."""
    base = resample(track, N)
    ahead = np.roll(base, -1, 0) - np.roll(base, 1, 0)
    ahead /= np.hypot(*ahead.T)[:, None]
    side, high = [], []
    for f in sorted(glob.glob(glob.escape(folder) + "/Race/*/*_tel.json")):
        if os.path.basename(f).split("_")[0] not in LAPS:
            continue
        t = json.load(open(f, encoding="utf-8"))
        t = t.get("tel", t)
        p = np.array([[np.nan if v is None else v for v in t[k]] for k in ("x", "y", "z", "rel_distance")], float).T
        p = p[~np.isnan(p).any(1)]
        if len(p) < 200:
            continue
        p[:, :3] /= 10
        # Look only near the same part of the lap: Suzuka crosses over itself.
        # Laps start at the line, except in Malaysia, where the feed cut most of them early.
        first = np.hypot(*(base - p[0, :2]).T).argmin()
        first = first if 20 < first < N - 20 else 0
        idx = np.round(p[:, 3:] * N).astype(int) + first + np.arange(-60, 61)
        d = np.hypot(*(base[idx % N] - p[:, None, :2]).transpose(2, 0, 1))
        i = idx[np.arange(len(p)), d.argmin(1)] % N
        ok = d.min(1) < 25
        i, p = i[ok], p[ok]
        off = (p[:, 0] - base[i, 0]) * -ahead[i, 1] + (p[:, 1] - base[i, 1]) * ahead[i, 0]
        order = np.argsort(i, kind="stable")
        i, off, z = i[order], off[order], p[order, 2]
        if len(np.unique(i)) < N / 6:
            continue
        loop = np.r_[i - N, i, i + N]
        side.append(np.interp(np.arange(N), loop, np.tile(off, 3)))
        high.append(np.interp(np.arange(N), loop, np.tile(z, 3)))
    assert len(high) >= 4, folder
    left = np.c_[-ahead[:, 1], ahead[:, 0]]
    return base + left * smooth(np.median(side, axis=0), 2)[:, None], smooth(np.median(high, axis=0), 2.5), len(high)


def radius(line):
    """Turning circle at each point, in metres."""
    a, b = line - np.roll(line, 1, 0), np.roll(line, -1, 0) - line
    turn = np.abs(np.arctan2(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0], (a * b).sum(1)))
    return np.hypot(*b.T) / np.maximum(turn, 1e-6)


def ease_kinks(line, tightest=8):
    """GPS leaves kinks no car could drive. Round those off and leave the rest alone."""
    for _ in range(200):
        kink = radius(line) < tightest
        if not kink.any():
            break
        w = np.clip(smooth(kink.astype(float), 2) * 4, 0, 1)[:, None]
        line = line + (smooth(line, 1.2) - line) * w
    return line


def survey(path, line):
    """Pull the line onto the surveyed centre line and read the widths off it."""
    raw = np.loadtxt(path, delimiter=",")
    to, back, _ = lay_over(raw, line)
    s = np.c_[to(raw), raw[:, 2:]]
    if back:
        s = s[::-1][:, [0, 1, 3, 2]]
    s = resample(s, 3200)
    start = np.hypot(*(s[:, :2] - line[0]).T).argmin()
    s = np.roll(s, -start, axis=0)
    idx = np.arange(N)[:, None] * 4 + np.arange(-240, 241)
    d = np.hypot(*(s[idx % 3200, :2] - line[:, None]).transpose(2, 0, 1))
    pick = s[idx[np.arange(N), d.argmin(1)] % 3200]
    good = d.min(1) < 11  # further away means the layout has changed since the survey
    trust = np.clip(smooth(smooth(good.astype(float), 3) > 0.9, 4), 0, 1)[:, None]
    middle = np.median(s[:, 2:], axis=0)
    moved = line + (pick[:, :2] - line) * trust
    width = middle + (pick[:, 2:] - middle) * trust
    return smooth(moved, 1.2), smooth(width[:, 1], 2), smooth(width[:, 0], 2), float(good.mean())


def pieces(shape):
    """Plain polygons without holes: a lake with an island is cut through the island."""
    if shape.is_empty:
        return
    if hasattr(shape, "geoms"):
        for g in shape.geoms:
            yield from pieces(g)
    elif isinstance(shape, Polygon):
        if not shape.interiors:
            yield shape
            return
        x = Polygon(shape.interiors[0]).representative_point().x
        x0, y0, x1, y1 = shape.bounds
        yield from pieces(shape.intersection(box(x0 - 1, y0 - 1, x, y1 + 1)))
        yield from pieces(shape.intersection(box(x, y0 - 1, x1 + 1, y1 + 1)))


def scenery(features, place, line, left, right, pit):
    road = shapely.union_all([LineString(line[[i, (i + 1) % N]]).buffer(max(left[i], right[i]) + 2.5) for i in range(N)])
    clear = shapely.union_all([road] + ([LineString(pit).buffer(6)] if len(pit) > 1 else []))
    loop = LineString(np.vstack([line, line[:1]]))
    near = {m: loop.buffer(m) for m in (60, 160, 260, 500)}
    ring = lambda g: [int(round(v * 10)) for xy in g.exterior.coords[:-1] for v in xy]
    out = dict(stands=[], buildings=[], water=[], woods=[], sand=[], paved=[], trees=[])
    trees = []
    gravel = shapely.union_all([place(shapely.make_valid(shapely.from_wkb(f["geometry"])))
                                for f in features if f.get("class") in ("sand", "gravel", "shingle")])

    def add(kind, shape, reach, tolerance, smallest):
        shape = shape.buffer(0).intersection(near[reach]).difference(clear)
        found = []
        for g in pieces(shape.simplify(tolerance)):
            if g.area >= smallest and len(g.exterior.coords) > 3:
                found.append(ring(g))
        out[kind] += found

    for f in features:
        kind, sub, cls = f["type"], f.get("subtype"), f.get("class")
        g = place(shapely.from_wkb(f["geometry"]))
        if not g.is_valid:
            g = shapely.make_valid(g)
        if kind == "building":
            stand = cls in ("grandstand", "stadium")
            if g.area < (30 if stand else 50) or not g.intersects(near[260 if stand else 160]):
                continue
            # Shapes with no class were found by computer in satellite pictures. Some are gravel traps
            # mistaken for a pale roof, and some were measured to be flat on the ground.
            if not cls and f.get("height") is not None and f["height"] < 2:
                continue
            if not cls and g.intersects(near[60]) and g.intersection(gravel).area > g.area * 0.5:
                continue
            free = g.difference(clear)
            if free.area < g.area * 0.6:  # a bridge or gate over the track, or a changed layout
                continue
            h = f.get("height") or (f.get("num_floors") or 0) * 3.3 or (9 if stand else HEIGHT.get(cls, 6 + min(g.area / 400, 6)))
            for p in pieces(free.simplify(0.8)):
                if p.area > 30:
                    out["stands" if stand else "buildings"].append(dict(p=ring(p), h=round(min(h, 320), 1), near=p.distance(loop)))
        elif g.geom_type == "Point":
            if cls == "tree":
                trees.append(g)
        elif cls == "tree_row":
            trees += [part.interpolate(d) for part in getattr(g, "geoms", [g]) if part.geom_type == "LineString"
                      for d in np.arange(4, part.length, 9)]
        elif g.geom_type in ("LineString", "MultiLineString"):
            if cls in ("river", "canal"):
                add("water", g.buffer(5), 500, 2, 60)
        elif kind == "water":
            add("water", g, 60 if cls == "swimming_pool" else 500, 1.5, 40)
        elif cls in ("forest", "wood"):
            add("woods", g, 500, 4, 200)
        elif cls in ("sand", "beach", "gravel", "shingle"):
            add("sand", g, 160, 1, 25)
        elif cls in ("pedestrian", "plaza", "parking"):
            add("paved", g, 160, 1.5, 150)

    # Closest first, so a cap in a dense city drops what is least visible from the track.
    for kind, most in (("stands", 200), ("buildings", 700)):
        out[kind] = sorted(out[kind], key=lambda b: b.pop("near"))[:most]
    trees = [t for t in trees if near[160].contains(t) and not clear.buffer(2).contains(t)]
    trees.sort(key=loop.distance)
    out["trees"] = [int(round(v * 10)) for t in trees[:1500] for v in (t.x, t.y)]
    return out


def build(name, races, telemetry, widths, maps, features, data):
    geo_id, survey_file, typical = CIRCUITS[name]
    metas = {r["id"]: json.load(open(f"{data}/{r['id']}.json", encoding="utf-8")) for r in races}
    # "Bahrain Grand Prix in Malaysia" sits in the folder of its usual name.
    folders = {r["id"]: f"{telemetry}/{r['season']}/{r['race'].split(' in ')[0]}" for r in races}
    race = next(r for r in races if os.path.isdir(folders[r["id"]] + "/Race"))
    meta = metas[race["id"]]
    line, z, laps = laps_line(folders[race["id"]], np.array(meta["track"], float) / 10)
    if survey_file:
        line, left, right, share = survey(f"{widths}/tracks/{survey_file}.csv", line)
    else:
        left = right = np.full(N, typical / 2)
        share = 0.0
    line = ease_kinks(line)
    if not survey_file:
        line = resample(line, N)  # a seam at the start line can leave points bunched up

    lonlat = np.array(json.load(open(f"{maps}/circuits/{geo_id}.geojson"))["features"][0]["geometry"]["coordinates"], float)[:, :2]
    origin = lonlat.mean(0)
    metres = np.array([111320 * np.cos(np.radians(origin[1])), 111320 * (1 - 0.0034 * np.cos(np.radians(2 * origin[1])))])
    _, _, (turn, k, move) = lay_over((lonlat - origin) * metres, line)
    m = k * turn * metres
    shift = move - m @ origin
    place = lambda g: affinity.affine_transform(g, [m[0, 0], m[0, 1], m[1, 0], m[1, 1], *shift])
    around = scenery(features[geo_id], place, line, left, right, np.array(meta["pitLane"], float).reshape(-1, 2) / 10)

    out = dict(circuit=name, track=np.round(line * 10).astype(int).tolist(), z=np.round(z - z.min(), 2).tolist(),
               left=np.round(left, 1).tolist(), right=np.round(right, 1).tolist(),
               widths="measured" if survey_file else "typical", scenery=around)
    slug = re.sub("[^a-z0-9]+", "-", name.lower()).strip("-")
    os.makedirs(f"{data}/circuits", exist_ok=True)
    path = f"{data}/circuits/{slug}.json"
    json.dump(out, open(path, "w", encoding="utf-8"), separators=(",", ":"))
    print(f"{slug:20s} laps {laps:2d}  climb {np.ptp(z):5.1f} m  surveyed {share:4.0%}  width {np.mean(left + right):4.1f} m  "
          + "  ".join(f"{k} {len(v) // (2 if k == 'trees' else 1)}" for k, v in around.items()) + f"  {os.path.getsize(path) // 1024} KB", flush=True)


def main(telemetry, widths, maps, scenery_file, data, *only):
    features = pickle.load(open(scenery_file, "rb"))
    by = {}
    for r in json.load(open(f"{data}/index.json", encoding="utf-8")):
        by.setdefault(r["circuit"], []).append(r)
    for name, races in by.items():
        if not only or name in only:
            build(name, races, telemetry, widths, maps, features, data)


if __name__ == "__main__":
    main(*sys.argv[1:])
