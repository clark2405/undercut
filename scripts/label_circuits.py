"""Add sector lines, corner positions and corner names to the circuit files.

Run it after build_circuits.py, which writes the files from scratch:

    python scripts/label_circuits.py <telemetry> public/data

Sector lines are where the cars were at their official sector times. Corner positions come
from the race files, and corner names from corner_names.json, which lists its sources.
"""
import glob, json, os, re, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))

# The feed has no corners for these two. Track points of the tightest part of each corner,
# numbered as in published guides. At Madrid, turn 7 is the highest point and turn 12 is La Monumental.
PLACED = {
    "Sepang": [92, 109, 140, 225, 281, 309, 366, 381, 452, 473, 504, 552, 579, 606, 744],
    "Madring": [64, 73, 86, 200, 226, 260, 281, 291, 306, 331, 346, 399, 489, 513, 543, 557, 590, 625, 655, 707, 729, 775],
}


def number(v):
    return v if isinstance(v, (int, float)) else np.nan


def sector_lines(folder, track):
    """Where on the track, as track points, cars were when each sector ended."""
    found = [[], []]
    for path in sorted(glob.glob(glob.escape(folder) + "/Race/*/laptimes.json")):
        laps = json.load(open(path, encoding="utf-8"))
        for i, n in enumerate(laps["lap"]):
            tel = os.path.join(os.path.dirname(path), f"{n}_tel.json")
            if not 3 <= i <= 25 or not os.path.exists(tel):
                continue
            t = json.load(open(tel, encoding="utf-8"))
            t = t.get("tel", t)
            time, x, y = (np.array([number(v) for v in t[k]], float) for k in ("time", "x", "y"))
            time = time + number(laps["lST"][i])
            for k, key in enumerate(("s1T", "s2T")):
                at = number(laps[key][i])
                if time[0] < at < time[-1]:
                    far = np.hypot(track[:, 0] - np.interp(at, time, x), track[:, 1] - np.interp(at, time, y))
                    if far.min() < 300:
                        found[k].append(int(far.argmin()))
    assert min(map(len, found)) >= 8, folder
    assert all(np.percentile(f, 75) - np.percentile(f, 25) <= 4 for f in found), folder
    return [int(np.median(f)) for f in found]


def outline(track):
    """The circuit as an SVG path in a box of 100, turned to lie flat like the big map."""
    p = track[::8] * [1, -1]
    if np.ptp(p[:, 1]) > np.ptp(p[:, 0]):
        p = track[::8, ::-1]
    p = p - (p.min(0) + p.max(0)) / 2
    p = np.round(p / np.abs(p).max() * 46 + 50).astype(int)
    return "M" + "L".join(f"{x} {y}" for x, y in p) + "Z"


def main(telemetry, data):
    names = json.load(open(os.path.join(HERE, "corner_names.json"), encoding="utf-8"))
    outlines, by = {}, {}
    for r in json.load(open(f"{data}/index.json", encoding="utf-8")):
        by.setdefault(r["circuit"], []).append(r)
    for circuit, races in by.items():
        path = f"{data}/circuits/{re.sub('[^a-z0-9]+', '-', circuit.lower()).strip('-')}.json"
        out = json.load(open(path, encoding="utf-8"))
        track = np.array(out["track"], float)
        folders = [f"{telemetry}/{r['season']}/{r['race'].split(' in ')[0]}" for r in races]
        folder = next(f for f in folders if glob.glob(glob.escape(f) + "/Race/*/laptimes.json"))
        if circuit in PLACED:
            spots = list(enumerate(PLACED[circuit], 1))
        else:
            meta = json.load(open(f"{data}/{races[0]['id']}.json", encoding="utf-8"))
            spots = [(n, int(np.hypot(track[:, 0] - x, track[:, 1] - y).argmin())) for n, x, y in meta["corners"]]
        # Hungary's feed also lists 1A and 12A, which are bends inside a corner, under the same number.
        spots = [s for k, s in enumerate(spots) if s[0] not in [q[0] for q in spots[:k]]]
        called = names.get(circuit, {}).get("corners", {})
        out["sectors"] = sector_lines(folder, track)
        out["corners"] = [[n, i, called[str(n)]] if called.get(str(n)) else [n, i] for n, i in spots]
        outlines[circuit] = outline(track)
        json.dump(out, open(path, "w", encoding="utf-8"), separators=(",", ":"), ensure_ascii=False)
        print(f"{circuit:20s} sectors {out['sectors']}  corners {len(spots)}, named {len(called)}")
    # The race picker shows these before any circuit file is loaded.
    with open(os.path.join(HERE, "../src/outlines.json"), "w", encoding="utf-8") as f:
        f.write(json.dumps(outlines, indent=1) + "\n")


if __name__ == "__main__":
    main(*sys.argv[1:])
