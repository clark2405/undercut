"""Convert raw TracingInsights race telemetry into the compact files the app loads.

    python scripts/build_race.py "<dataset>/2024/British Grand Prix/Race" public/data 2024-british

A fourth argument names another built race at the same circuit, for a race whose own
positions are too broken to use. It lends the track, and cars are placed by speed and
sector times:

    python scripts/build_race.py "<dataset>/2026/Monaco Grand Prix/Race" public/data 2026-monaco 2025-monaco

Writes <id>.json (drivers, laps, weather, events) and <id>.race (gzipped car samples).
The binary holds these columns per car, in driver order, n samples each. Two-byte
columns store all low bytes, then all high bytes, because that compresses better.
    x, y       int16  position in 0.4 m steps, second differences
    progress   int16  laps * 20000, second differences
    speed      uint8  km/h / 2, differences mod 256
    throttle   uint8  percent, differences mod 256
    flags      uint8  gear | brake << 4 | in pit lane << 5
"""
import gzip, json, os, re, sys
import numpy as np
from scipy.linalg import solveh_banded

DT = 0.5
P_SCALE = 20000
XY_STEP = 4
STEP = 0.25  # seconds between the points where a car is placed
N = 2400  # points on the reference line
CIRCUIT_NAMES = {"Kuala Lumpur": "Sepang"}  # the feed uses the city
# Metres from the timing line to first place on the grid, from other races at the same circuit.
# Only for races whose own feed does not show where the cars stood.
FRONT_ROW = {"Shanghai": 161, "Monte Carlo": -29, "Hungaroring": 18}
TYRES = dict(SOFT="S", MEDIUM="M", HARD="H", INTERMEDIATE="I", WET="W")
# Drivers who were entered but never started, where the feed leaves them out.
ABSENT = {
    "2024-sao-paulo": {"ALB": "Alexander Albon"},
    "2025-spanish": {"STR": "Lance Stroll"},
    "2026-australian": {"PIA": "Oscar Piastri", "HUL": "Nico Hulkenberg"},
    "2026-canadian": {"LIN": "Arvid Lindblad"},
    "2026-chinese": {"NOR": "Lando Norris", "PIA": "Oscar Piastri", "BOR": "Gabriel Bortoleto", "ALB": "Alexander Albon"},
    "2026-sao-paulo": {"BOT": "Valtteri Bottas"},
}
NAMES = {"Rafael Camara": "Rafael Câmara"}
num = lambda v: v if isinstance(v, (int, float)) and v == v else None
arr = lambda v: np.array([x if num(x) is not None else np.nan for x in v], float)


def fill(v):
    """Bridge missing samples from their neighbours."""
    bad = np.isnan(v)
    if bad.all():
        return np.zeros(len(v))
    if bad.any():
        v[bad] = np.interp(np.flatnonzero(bad), np.flatnonzero(~bad), v[~bad])
    return v


def read_car(load, d):
    code = d["driver"]
    try:
        L = load(code, "laptimes.json")
    except FileNotFoundError:
        return dict(info=d, laps=[])
    laps, prev_end = [], None
    for i, lap in enumerate(L["lap"]):
        try:
            t = load(code, f"{lap}_tel.json")
        except FileNotFoundError:
            break
        t = t.get("tel", t)
        lst, end = num(L["lST"][i]), num(L["sesT"][i])
        if lst is None:
            lst = prev_end
        if lst is None or len(t["time"]) < 10:
            break
        tel = {k: fill(arr(t[k])) for k in ("time", "x", "y", "speed", "throttle", "gear", "brake")}
        tel["time"] = tel["time"] + lst
        gps = np.isnan(arr(t["x"])).mean() < 0.5
        # After a red flag the feed can start a lap before the previous one ended.
        start = max(lst, prev_end) if prev_end else lst
        done = num(L["pos"][i]) is not None and end is not None
        if end is None:
            end = tel["time"][-1]
        m = (tel["time"] >= start - 1e-6) & (tel["time"] <= end + 0.5)
        if m.sum() < 5:
            break
        tel = {k: v[m] for k, v in tel.items()}
        laps.append(dict(start=start, end=end, tel=tel, done=done, gps=gps,
                         fresh=prev_end is None or start - prev_end > 1,
                         time=num(L["time"][i]), pos=num(L["pos"][i]),
                         pin=num(L["pin"][i]), pout=num(L["pout"][i]),
                         sectors=[num(L["s1T"][i]), num(L["s2T"][i])], s3=num(L["s3"][i]),
                         tyre=TYRES.get(L["compound"][i], "?"),
                         age=int(num(L["life"][i]) or 0), stint=int(num(L["stint"][i]) or 1)))
        prev_end = end
        if not done:
            break
    if not laps or max(l["tel"]["speed"].max() for l in laps) < 30:
        laps = []
    return dict(info=d, laps=laps)


def fix_tyres(meta):
    """Fill in tyres the feed names late, and count the laps on sets it gives no age for.

    In Miami in 2025 it named no tyres for 23 laps, missed the stops in them, and saw the later stops
    only on lap 33. Where an age is missing, the count starts with the set: used tyres can be older.
    """
    out = {e["code"]: e["lap"] for e in meta["events"] if e["kind"] == "retired"}
    for d in meta["drivers"]:
        # The tyre at the end repeats the last lap, unless the car retired on a lap it did not finish.
        extra = out.get(d["code"], 0) > len(d["laps"]) or not d["laps"]
        rows = [r[3:] for r in d["laps"]] + ([d["tyre"]] if extra else [])
        ends = [r[0] for r in d["laps"]]
        for n, (enter, leave) in enumerate(d["pits"]):
            new = next((k for k, t in enumerate(ends) if t > leave + 5), len(ends))
            if enter == 0 or not 0 < new < len(rows) or rows[new][2] != rows[new - 1][2]:
                continue
            # A set that turns up without a stop of its own went on at this one.
            after = d["pits"][n + 1][0] if n + 1 < len(d["pits"]) else 1e9
            late = next((k for k in range(new + 1, len(rows)) if rows[k][2] != rows[k - 1][2]), None)
            red = late and any(k == "red" and b > leave and a < ends[late - 1] for k, a, b in meta["neutral"])
            if late and ends[late - 1] < after - 5 and not red:
                tyre, age, stint = rows[late]
                for k in range(late, len(rows)):
                    if rows[k][2] == stint:
                        rows[k][1] += late - new
                for k in range(new, late):
                    rows[k] = [tyre, age + k - new, stint]
            # A stop on a lap without an age starts a new set, even where the feed carries on with the old one.
            elif rows[new - 1][1] == 0:
                for r in rows[new:]:
                    r[2] += 1
        first = 0
        while first < len(rows):
            end = known = first
            while end < len(rows) and rows[end][2] == rows[first][2]:
                end += 1
            while known < end and rows[known][1] == 0:
                known += 1
            if known - first > 1 or known > first and (known == end or rows[first][0] == "?"):
                late, start = (known - first, rows[known][1]) if known < end else (0, 1)
                for k in range(first, end):
                    if rows[k][0] == "?" and known < end:
                        rows[k][0] = rows[known][0]
                    rows[k][1] = rows[k][1] + late if k >= known else start + k - first
            first = end
        for r, new in zip(d["laps"], rows):
            r[3:] = new
        d["tyre"] = rows[-1]


def fix_clocks(racing):
    """Correct lap ends that disagree with the car's own sector times.

    In Malaysia in 2026 the feed ended every lap of 21 cars 19.6 s early. Their sector and pit
    times were right, and the end of sector two plus the time for sector three gives the true end.
    """
    for c in racing:
        laps = c["laps"]
        off = [l["sectors"][1] + l["s3"] - l["end"] for l in laps if l["done"] and l["sectors"][1] and l["s3"]]
        off = float(np.median(off)) if off else 0
        if abs(off) < 2:
            continue
        print(f'{c["info"]["driver"]}: lap ends moved by {off:+.2f} s')
        # The telemetry was cut at the wrong times too, so join it up and cut it again.
        whole = {k: np.concatenate([l["tel"][k] for l in laps]) for k in laps[0]["tel"]}
        time, keep = np.unique(whole["time"], return_index=True)
        whole = {k: v[keep] for k, v in whole.items()}
        for i, l in enumerate(laps):
            l["start"] += off if i else 0  # the start of the race is right
            l["end"] += off if l["done"] else 0
        if laps[-1]["done"] and time[-1] < laps[-1]["end"] - 1:
            # Nothing was recorded for the last few seconds. Repeat them from the lap before.
            step = laps[-1]["end"] - laps[-1]["start"]
            tail = (time > time[-1] - step) & (time <= laps[-1]["start"])
            whole = {k: np.r_[v, v[tail] + (step if k == "time" else 0)] for k, v in whole.items()}
        for l in laps:
            m = (whole["time"] >= l["start"] - 1e-6) & (whole["time"] <= l["end"] + 0.5)
            l["tel"] = {k: v[m] for k, v in whole.items()}


def fix_splits(racing):
    """Move a lap end that came far too late, so that the next lap is as long as its own lap time.

    After the red flag in Japan in 2024 one car was given a lap of three seconds.
    """
    for c in racing:
        for l, m in zip(c["laps"], c["laps"][1:]):
            if not (l["done"] and m["done"] and m["time"]) or m["fresh"] or m["end"] - m["start"] > 0.5 * m["time"]:
                continue
            at = m["end"] - m["time"]
            if at < l["start"] + 20:
                continue
            print(f'{c["info"]["driver"]}: lap end moved by {at - l["end"]:+.1f} s')
            tel = {k: np.concatenate([l["tel"][k], m["tel"][k]]) for k in l["tel"]}
            l["end"] = m["start"] = at
            for q in (l, m):
                cut = (tel["time"] >= q["start"] - 1e-6) & (tel["time"] <= q["end"] + 0.5)
                q["tel"] = {k: v[cut] for k, v in tel.items()}


def wet_start(load, info, racing):
    """When the field lined up again after starting the race behind the safety car, if it did.

    The status feed leaves this out. Race control announces the standing start a lap ahead.
    """
    try:
        log = load("rcm.json")
    except FileNotFoundError:
        return None
    zero = np.datetime64(info["t0_date"])
    said = [((np.datetime64(t) - zero) / np.timedelta64(1, "s"), m) for t, m in zip(log["time"], log["msg"])]
    go = info["session_start_time"]
    before = [m for t, m in said if t < go and m.startswith("SAFETY CAR LIGHTS")]
    call = [t for t, m in said if go < t < go + 1200 and m == "STANDING START"]
    if not before or not before[-1].endswith("ON") or not call:
        return None
    # Cars that turned into the pits to change tyres end this lap early, so they do not count.
    return min((l["end"] for c in racing for l in c["laps"]
                if l["done"] and l["pin"] is None and l["start"] < call[0] < l["end"]), default=None)


def reference_line(racing):
    """The fastest lap that did not touch the pit lane, as N evenly spaced points."""
    lap = min((l for c in racing for l in c["laps"]
               if l["time"] and l["gps"] and l["done"] and not l["fresh"] and l["pin"] is None and l["pout"] is None),
              key=lambda l: l["time"])
    pts = np.c_[lap["tel"]["x"], lap["tel"]["y"]]
    pts = np.vstack([pts, pts[:1]])
    pts = pts[np.r_[True, np.hypot(*np.diff(pts, axis=0).T) > 0]]
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]
    u = np.linspace(0, s[-1], N, endpoint=False)
    return np.c_[np.interp(u, s, pts[:, 0]), np.interp(u, s, pts[:, 1])], s[-1] / 10


def project(ref, x, y, guess):
    """Nearest point on the reference line, near where the car is expected to be, and metres to it."""
    win = np.arange(-160, 161)
    idx = np.round(guess * N).astype(int)[:, None] + win
    q = ref[idx % N]
    d = (q[..., 0] - x[:, None]) ** 2 + (q[..., 1] - y[:, None]) ** 2
    k = np.argmin(d, axis=1)
    row = np.arange(len(x))
    return idx[row, k] / N, np.sqrt(d[row, k]) / 10


def repair_speed(length, lap):
    """If the speed sensor was down for a lap, work speed out from the positions."""
    t = lap["tel"]
    dist = np.sum(t["speed"][1:] / 3.6 * np.diff(t["time"]))
    if not (lap["gps"] and lap["done"] and not lap["fresh"]) or 0.85 * length < dist < 1.15 * length:
        return
    even = np.arange(t["time"][0], t["time"][-1], 0.25)
    step = np.hypot(np.gradient(np.interp(even, t["time"], t["x"])), np.gradient(np.interp(even, t["time"], t["y"])))
    speed = np.convolve(np.pad(step / 10 / 0.25 * 3.6, 3, mode="edge"), np.ones(7) / 7, mode="valid")
    if 0.85 * length < speed.sum() / 3.6 * 0.25 < 1.15 * length:
        t["speed"] = np.interp(t["time"], even, np.minimum(speed, 370))


def runs(same, least):
    """Marks every stretch of at least `least` True values in a row."""
    edge = np.flatnonzero(np.diff(np.r_[0, same.astype(int), 0]))
    out = np.zeros(len(same), bool)
    for a, b in edge.reshape(-1, 2):
        out[a:b] = b - a >= least
    return out


def signals(length, laps):
    """One unbroken run of laps on an even clock, with a note of where each signal had frozen."""
    tel = {k: np.concatenate([l["tel"][k] for l in laps]) for k in ("time", "x", "y", "speed")}
    time, keep = np.unique(tel["time"], return_index=True)
    raw = tel["speed"][keep]
    even = np.arange(time[0], time[-1] + STEP, STEP)
    at = np.clip(np.searchsorted(time, even), 0, len(time) - 1)
    held = lambda v: np.r_[False, np.abs(np.diff(v[at])) < 1e-9]
    x, y = (np.interp(even, time, tel[k][keep]) for k in ("x", "y"))
    speed = np.interp(even, time, raw)
    # Nothing holds exactly the same speed for long except a car that stands still or is in the pits.
    pits = np.zeros(len(even), bool)
    for l, m in zip(laps, laps[1:] + laps[-1:]):
        if l["pin"]:
            pits |= (even > l["pin"] - 1) & (even < (m["pout"] or l["pin"] + 40) + 1)
    same = held(raw) & (speed > 3) & ~pits
    stuck, short = runs(same, int(3 / STEP)), runs(same, int(1.25 / STEP))
    short &= ~stuck
    # A frozen position still trembles by a few centimetres.
    near = lambda v: np.r_[False, np.abs(np.diff(v)) < 3]
    lost = runs(near(x) & near(y), int(1.5 / STEP)) & (speed > 25)
    for l in laps:
        if not l["gps"]:
            lost |= (even >= l["start"]) & (even <= l["end"])
    # A car that completes a lap without ever moving has lost its signal.
    still = held(raw) & (speed <= 3) & ~pits
    for l in laps:
        m = (even >= l["start"]) & (even <= l["end"])
        if l["done"] and speed[m].sum() / 3.6 * STEP < 0.85 * length:
            dead = runs(still & m, int(12 / STEP))
            stuck |= dead
            lost |= dead & runs(near(x) & near(y), int(1.5 / STEP))
    if short.any():  # a car speeds up or slows down evenly enough over two seconds
        speed[short] = np.interp(even[short], even[~short], speed[~short])
    parked = stuck & (np.hypot(x - x[-1], y - y[-1]) < 30)
    if parked[-1] and not laps[-1]["done"]:  # the signal died with the car
        dead = np.flatnonzero(~parked)
        dead = dead[-1] + 1 if len(dead) else 0
        speed[dead:] = 0
        stuck[dead:] = False
    return dict(t=even, x=x, y=y, v=speed, stuck=stuck, short=short, lost=lost, pits=pits)


def solve(d, loose, gps, trust, pins):
    """The distances that agree best with the driven distances `d`, the positions and the pins.

    Least squares over neighbours only, so it is one banded system however long the race is.
    """
    n = len(gps)
    diag, side, rhs = np.zeros(n), np.zeros(n), np.zeros(n)
    w = 1 / loose ** 2
    diag[:-1] += w
    diag[1:] += w
    side[1:] -= w
    rhs[:-1] -= w * d
    rhs[1:] += w * d
    diag += trust
    rhs += trust * gps
    for i, f, where, tight in pins:
        w = 1 / tight ** 2
        diag[i] += w * (1 - f) ** 2
        diag[i + 1] += w * f ** 2
        side[i + 1] += w * f * (1 - f)
        rhs[i] += w * (1 - f) * where
        rhs[i + 1] += w * f * where
    return solveh_banded(np.vstack([side, diag]), rhs)


def pin(sig, t, where, tight=1.0):
    f = np.clip((t - sig["t"][0]) / STEP, 0, len(sig["t"]) - 1.001)
    return int(f), f - int(f), where, tight


def fuse(ref, length, sig, pins, usual=None):
    """Metres covered at every step, from speed, positions and official times together.

    Each signal fails now and then: a speed that freezes for half a minute, or positions that stop
    and then arrive seconds late. Speed says how fast the car moves and the positions only steer it,
    and positions that cannot be true for a car at that speed are left out.
    """
    v = sig["v"].copy()
    stuck, lost = sig["stuck"], sig["lost"]
    smooth = lambda a: np.convolve(np.pad(a, 4, mode="edge"), np.ones(9) / 9, mode="valid")
    if stuck.any():
        seen = np.minimum(np.hypot(np.gradient(smooth(sig["x"])), np.gradient(smooth(sig["y"]))) / 10 / STEP * 3.6, 350)
        v[stuck & ~lost] = seen[stuck & ~lost]
    none = np.zeros(len(v))
    blind = stuck & lost
    loose = np.where(stuck, 4.0, np.where(sig["short"], 2.0, 1.0))[1:]
    step = lambda: (v[1:] + v[:-1]) / 2 / 3.6 * STEP
    s = solve(step(), loose, none, none, pins)
    if blind.any() and usual is not None:
        for _ in range(4):
            v[blind] = np.interp(s[blind] / length % 1 * len(usual) - 0.5, np.arange(len(usual)), usual, period=len(usual)) * sig["pace"][blind]
            v = np.where(sig["pits"] & blind, 80, np.minimum(v, np.where(blind, sig["getaway"], 400)))
            s = solve(step(), loose, none, none, pins)
    use = ~lost
    lag = 0.0
    trust = none
    for turn in range(8):
        if not use.any():
            break
        if turn in (0, 2):  # the answer hardly moves after that, and this is the slow part
            at, off = project(ref, sig["x"], sig["y"], s / length)
        # Positions are a few tenths old, and how many differs from car to car.
        late = s - at * length
        fast = use & (v > 100) & (np.abs(late) < 60) & (off < 20)
        lag = float(np.clip(np.median(late[fast] / (v[fast] / 3.6)), 0, 1)) if fast.sum() > 100 else lag
        gps = at * length + lag * v / 3.6
        # Far off counts for almost nothing, so late positions cannot drag the car back.
        trust = use / 30 ** 2 / (1 + ((s - gps) / 25) ** 2) ** 2 / (1 + (off / 25) ** 2)
        s = solve(step(), loose, gps, trust, pins)
    sig["v2"] = v
    sig["bad"] = lost | (trust * 30 ** 2 < 0.05)
    return s


def usual_speed(length, parts):
    """The middle speed of the whole field at each place on the lap."""
    where = np.concatenate([(s / length % 1 * 200).astype(int) for sig, s in parts])
    v = np.concatenate([np.where(sig["stuck"], np.nan, sig["v"]) for sig, s in parts])
    return np.array([np.nanmedian(v[where == k]) if (where == k).any() else 150.0 for k in range(200)])


def usual_pedals(laps):
    """Where a car's signal had frozen, show the pedals and gear most cars use at that place."""
    where = np.concatenate([(l["p"] % 1 * 200).astype(int) for l in laps])
    good = ~np.concatenate([l["blind"] for l in laps])
    for col in ("throttle", "gear", "brake"):
        v = np.concatenate([l["tel"][col] for l in laps]).astype(float)
        table = np.array([np.median(v[good & (where == k)]) if (good & (where == k)).any() else 0 for k in range(200)])
        for l in laps:
            l["tel"][col] = np.where(l["blind"], table[(l["p"] % 1 * 200).astype(int)], l["tel"][col])


def lent_speeds(out_dir, lender):
    """What cars usually do at 200 places round the lap, from the fast laps of another race here."""
    meta = json.load(open(os.path.join(out_dir, lender + ".json"), encoding="utf-8"))
    raw = np.frombuffer(gzip.decompress(open(os.path.join(out_dir, lender + ".race"), "rb").read()), np.uint8)
    raw = raw.reshape(len(meta["drivers"]), 9, meta["samples"])
    quick = 1.03 * np.median([l[1] for d in meta["drivers"] for l in d["laps"] if l[1]])
    where, rows = [], []
    for d, c in zip(meta["drivers"], raw):
        step = (c[4].astype(np.uint16) | (c[5].astype(np.uint16) << 8)).astype(np.int16).astype(np.int64)
        p = np.cumsum(np.cumsum(step)) / meta["progressScale"]
        ok = np.isin(p.astype(int), [i for i, l in enumerate(d["laps"]) if i > 1 and l[1] and l[1] < quick]) & ((c[8] >> 5) == 0)
        where.append((p[ok] % 1 * 200).astype(int))
        rows.append(np.c_[np.cumsum(c[6].astype(int)) % 256 * 2, np.cumsum(c[7].astype(int)) % 256, c[8] & 15, c[8] >> 4 & 1][ok])
    where, rows = np.concatenate(where), np.concatenate(rows).astype(float)
    return np.array([np.median(rows[where == k], axis=0) for k in range(200)])


def speeds_are_useless(length, racing):
    """True for a race whose recorded speeds do not even add up to the length of a lap."""
    drive = lambda l: np.sum(l["tel"]["speed"][1:] / 3.6 * np.diff(l["tel"]["time"])) / length
    off = [abs(drive(l) - 1) for c in racing for l in c["laps"][1:] if l["done"] and not l["fresh"]]
    return float(np.median(off)) > 0.04


def grid_places(ref, length, racing, front=None):
    """Metres from the timing line for every car at the start, on places 8 m apart.

    Standing positions are a few metres out, which puts cars on top of each other. Where most of
    them are useless, the order at the first sector line stands in, with the front row at `front`.
    """
    stand = {}
    for k, c in enumerate(racing):
        l = c["laps"][0]
        if l["pout"] and not l["pin"]:
            continue  # starts from the pit lane
        near = np.arange(-300, 300)
        d = np.hypot(ref[near % N, 0] - l["tel"]["x"][0], ref[near % N, 1] - l["tel"]["y"][0])
        stand[k] = near[d.argmin()] / N * length if l["gps"] and d.min() < 300 else np.nan
    order = sorted((k for k in stand if stand[k] == stand[k]), key=lambda k: -stand[k])
    m = np.array([stand[k] for k in order])
    fit = float(np.median(m + 8 * np.arange(len(m)))) if len(m) else 0.0
    good = len(m) > 0.7 * len(stand) and np.median(-np.diff(m)) > 5
    if not good:
        first = lambda k: racing[k]["laps"][0]["sectors"][0] or racing[k]["laps"][0]["end"]
        order = sorted(stand, key=first)
        fit = front if front is not None else fit
        print(f"grid made up from the order at the first sector line, front at {fit:.0f} m")
        return {k: fit - 8 * i for i, k in enumerate(order)}
    out, place = {}, -1
    for i, k in enumerate(order):
        # Someone who did not start leaves an empty place.
        place = max(place + 1, min(int(round((fit - m[i]) / 8)), place + 2))
        out[k] = fit - 8 * place
    if place > len(order) + 2:
        out = {k: fit - 8 * i for i, k in enumerate(order)}
    return out


def place_cars(ref, length, racing, front=None, lent=None):
    """Works out how far round every car is, and gives each lap its share of the answer in l["p"].

    Two passes. The first shows where on the lap the two sector lines are. The second pins every
    car to them, because a few tenths are enough to swap two cars running nose to tail.
    """
    grid = grid_places(ref, length, racing, front)
    parts = []
    for car, c in enumerate(racing):
        part = []
        for i, l in enumerate(c["laps"]):
            if l["fresh"] and part:
                parts.append((car, part))
                part = []
            part.append((i, l))
        parts.append((car, part))

    ordinary = np.median([l["time"] for c in racing for l in c["laps"] if l["time"]])
    work = []
    for car, part in parts:
        sig = signals(length, [l for _, l in part])
        first, lap = part[0]
        pins = []
        s0 = 0.0
        if lap["fresh"] and lap["gps"]:  # on the grid, or in the queue after a red flag: start from where it stands
            near = np.arange(-300, 300)
            q = ref[near % N]
            s0 = near[np.argmin(np.hypot(q[:, 0] - lap["tel"]["x"][0], q[:, 1] - lap["tel"]["y"][0]))] / N
        if first == 0 and car in grid:
            s0 = grid[car] / length
        pins.append(pin(sig, lap["start"], s0 * length))
        pins += [pin(sig, l["end"], (i - first + 1) * length) for i, l in part if l["done"]]
        # Behind a safety car everything is slower, by as much as the lap took longer.
        sig["pace"], sig["getaway"] = np.ones(len(sig["t"])), np.full(len(sig["t"]), 400.0)
        for _, l in part:
            if l["done"] and l["time"]:
                sig["pace"][(sig["t"] >= l["start"]) & (sig["t"] <= l["end"])] = np.clip(ordinary / l["time"], 0.2, 1.1)
        if lap["fresh"]:
            sig["getaway"] = np.maximum(sig["t"] - lap["start"], 0) * 36
        work.append([part, first, sig, pins])

    if lent is not None:  # the speeds of this race cannot be used at all
        for _, _, sig, _ in work:
            sig["stuck"][:] = sig["lost"][:] = True
        usual = lent[:, 0]
        done = [(sig, fuse(ref, length, sig, pins, usual)) for _, _, sig, pins in work]
    else:
        done = [(sig, fuse(ref, length, sig, pins)) for _, _, sig, pins in work]
        usual = usual_speed(length, done)
    seen = [[], []]
    for (part, first, _, _), (sig, s) in zip(work, done):
        for i, l in part:
            for k, t in enumerate(l["sectors"]):
                if t is not None and l["start"] < t < l["end"] and l["done"] and not l["fresh"]:
                    seen[k].append(float(np.interp(t, sig["t"], s)) / length - (i - first))
    line = [float(np.median(v)) if len(v) > 50 else None for v in seen]

    for part, first, sig, pins in work:
        for i, l in part:
            for k, t in enumerate(l["sectors"]):
                if t is None or line[k] is None or not l["start"] < t < l["end"]:
                    continue
                pins.append(pin(sig, t, (i - first + line[k]) * length))
        s = fuse(ref, length, sig, pins, usual)
        for i, l in part:
            t = l["tel"]
            p = np.maximum.accumulate(np.interp(t["time"], sig["t"], s) / length - (i - first))
            l["p"] = np.minimum(p, 1 if l["done"] else 0.999)
            mended = np.interp(t["time"], sig["t"], sig["v2"])
            t["speed"] = np.where(np.abs(mended - t["speed"]) > 8, mended, t["speed"])
            l["blind"] = np.interp(t["time"], sig["t"], sig["stuck"].astype(float)) > 0.5
            l["bad"] = np.interp(t["time"], sig["t"], runs(sig["bad"], int(1.5 / STEP)).astype(float))
    return line


def stoppages(info, racing):
    """Stretches of a red flag when no car was moving. The replay skips them."""
    st = info["session_status"]
    out, start = [], None
    for t, s in zip(st["Time"], st["Status"]):
        if s == "Aborted":
            start = t
        elif s == "Started" and start is not None:
            grid = np.arange(start, t, 1.0)
            moving = np.zeros(len(grid), bool)
            for c in racing:
                for l in c["laps"]:
                    if l["end"] < start or l["start"] > t:
                        continue
                    tt = l["tel"]["time"]
                    v = np.interp(grid, tt, l["tel"]["speed"], left=0, right=0)
                    moving |= v > 15
            edges = np.r_[-1, np.flatnonzero(moving), len(grid)]
            k = np.argmax(np.diff(edges))
            a, b = start + edges[k] + 1, start + edges[k + 1] - 1
            if b - a > 30:
                out.append((a + 5, b - 5))
            start = None
    return out


def driver_records(load, year):
    """Some races ship driver codes and teams only. Fill the rest from the same season."""
    here = os.path.dirname(os.path.abspath(__file__))
    known = json.load(open(os.path.join(here, "fallback.json"), encoding="utf-8"))
    out = []
    for d in load("drivers.json")["drivers"]:
        first, last, number = known["drivers"].get(d["driver"], ["", d["driver"], ""])
        color = str(d.get("tc") or known["teams"].get(year, {}).get(d["team"], ""))
        out.append(dict(driver=d["driver"], team=d["team"], fn=d.get("fn") or first, ln=d.get("ln") or last,
                        dn=d.get("dn") or number, color="#" + color if len(color) == 6 else "#9aa3a8"))
    return out


def drop_bad_gps(ref, laps):
    """Stop trusting the positions on laps where the car is drawn well away from the track."""
    for l in laps:
        if l["gps"] and l["done"] and l["pin"] is None and l["pout"] is None:
            x, y = l["tel"]["x"][::5, None], l["tel"]["y"][::5, None]
            off = np.sqrt(((x - ref[::4, 0]) ** 2 + (y - ref[::4, 1]) ** 2).min(axis=1))
            l["gps"] = bool((off > 300).mean() < 0.15)


def build(src, out_dir, rid, lender=None):
    load = lambda *p: json.load(open(os.path.join(src, *p), encoding="utf-8"))
    info, corners, weather = load("session_info.json"), load("corners.json"), load("weather.json")
    t0 = info["session_start_time"]
    cars = [read_car(load, d) for d in driver_records(load, info["session_info"]["StartDate"][:4])]
    racing = [c for c in cars if c["laps"]]
    fix_clocks(racing)
    fix_splits(racing)
    everything = [l for c in racing for l in c["laps"]]
    if lender:
        lent = json.load(open(os.path.join(out_dir, lender + ".json"), encoding="utf-8"))
        track, length = np.array(lent["track"] + lent["track"][:1], float), lent["lapLength"]
        at = np.linspace(0, len(track) - 1, N, endpoint=False)
        ref = np.c_[[np.interp(at, np.arange(len(track)), track[:, k]) for k in (0, 1)]].T
        for l in everything:
            l["gps"] = False
    else:
        ref, length = reference_line(racing)
        drop_bad_gps(ref, everything)

    cuts = stoppages(info, racing)
    for c in racing:
        for l in c["laps"]:
            repair_speed(length, l)
    ground = info["session_info"]["Meeting"]["Circuit"]["ShortName"]
    lent_speed = lent_speeds(out_dir, lender) if lender and speeds_are_useless(length, racing) else None
    place_cars(ref, length, racing, FRONT_ROW.get(ground), lent_speed)
    if lent_speed is None:
        usual_pedals(everything)
    else:
        print("speeds, gears and pedals borrowed from", lender)
        for l in everything:
            at = (l["p"] % 1 * 200).astype(int) % 200
            pits = (l["tel"]["time"] < (l["pout"] or -1)) | (l["tel"]["time"] > (l["pin"] or np.inf))
            for k, col in enumerate(("throttle", "gear", "brake"), 1):
                l["tel"][col] = np.where(pits, l["tel"][col], lent_speed[at, k])
    for l in everything:
        # Where the positions are missing or wrong, put the car on the line by its progress.
        t = l["tel"]
        pits = np.zeros(len(t["time"]), bool)
        if l["gps"]:  # the pit lane is off the line, so there even a poor position is better
            pits |= t["time"] < (l["pout"] or -1) + 1
            pits |= t["time"] > (l["pin"] or np.inf) - 1
        w = np.where(pits, 0.0, l["bad"]) if l["gps"] else 1.0
        at = l["p"] % 1 * N
        for k, col in enumerate(("x", "y")):
            t[col] = t[col] + (np.interp(at, np.arange(N + 1), np.r_[ref[:, k], ref[0, k]]) - t[col]) * w

    def clock(t):
        """Session time to replay time, with the stoppages taken out."""
        t = np.asarray(t, float)
        r = t - t0
        for a, b in cuts:
            r = r - np.clip(t - a, 0, b - a)
        return r

    total = max(sum(l["done"] for l in c["laps"]) for c in racing)
    flag = min(c["laps"][-1]["end"] for c in racing if sum(l["done"] for l in c["laps"]) == total)
    end = float(clock(max(c["laps"][-1]["end"] for c in racing)))
    grid = np.arange(int(np.ceil(end / DT)) + 2) * DT

    built = []
    for c in racing:
        T, P, cols = [], [], {k: [] for k in ("x", "y", "speed", "throttle", "gear", "brake")}
        for i, l in enumerate(c["laps"]):
            t = l["tel"]
            # A car waiting at the line has not crossed it yet: keep it just short until its time comes.
            short = 1 - 1e-4 * np.clip(l["end"] - t["time"], 0, 60) if l["done"] else 1
            T.append(t["time"]), P.append(i + np.minimum(l["p"], short))
            for k in cols:
                cols[k].append(t[k])
            if l["done"]:  # the crossing itself, exactly
                T.append([l["end"]]), P.append([i + 1.0])
                for k in cols:
                    cols[k].append(t[k][-1:])
        T, P = np.concatenate(T), np.concatenate(P)
        order = np.argsort(T, kind="stable")
        T, P = clock(T[order]), np.maximum.accumulate(P[order])
        keep = np.r_[np.diff(T) > 0, True]
        g = {k: np.interp(grid, T[keep], np.concatenate(v)[order][keep]) for k, v in cols.items()}
        c["p"] = np.maximum.accumulate(np.interp(grid, T[keep], P[keep]))

        last = c["laps"][-1]
        c["finish"] = c["retired"] = None
        if last["done"] and last["end"] >= flag - 0.5:
            c["finish"] = round(float(clock(last["end"])), 3)
        elif last["done"]:
            c["retired"] = round(float(clock(last["end"])), 1)
        else:  # stopped out on track: keep it on the map for a little while
            v = last["tel"]
            stop = v["time"][np.flatnonzero(v["speed"] > 10)[-1]] if (v["speed"] > 10).any() else last["start"]
            c["retired"] = round(min(float(clock(stop)) + 15, end), 1)

        # Pair pit entries and exits in time order. A lone first exit is a pit lane start.
        marks = sorted([(l["pin"], 0) for l in c["laps"] if l["pin"]] + [(l["pout"], 1) for l in c["laps"] if l["pout"]])
        pits, entry = [], None
        for k, (t, leaving) in enumerate(marks):
            if not leaving:
                entry = t
            elif entry is not None or k == 0:
                pits.append([0.0 if entry is None else round(float(clock(entry)), 1), round(float(clock(t)), 1)])
                entry = None
        if entry is not None:
            pits.append([round(float(clock(entry)), 1), round(float(grid[-1]), 1)])
        c["pits"] = [[max(a, 0.0), b] for a, b in pits if b > max(a, 0)]
        c["cols"] = g
        built.append(c)

    # Cars starting from the pit lane wait behind the whole grid.
    waiting = [c for c in built if c["pits"] and c["pits"][0][0] == 0 and not c["laps"][0]["pin"]]
    back = min([c["p"][0] for c in built if c not in waiting] or [0])
    for k, c in enumerate(waiting):
        c["p"][grid < c["pits"][0][1]] = min(back - 0.001 * (k + 1), c["p"][0])

    planes = lambda v: v.astype("<i2").view("u1").reshape(-1, 2).T.tobytes()

    def second(v):
        d = np.diff(np.diff(np.round(v).astype(int), prepend=0), prepend=0)
        assert np.abs(d).max() < 32768
        return planes(d)

    small = lambda v: np.diff(v.astype(int), prepend=0).astype("u1").tobytes()
    blobs, drivers = [], []
    for c in built:
        g = c["cols"]
        inpit = np.zeros(len(grid), int)
        for a, b in c["pits"]:
            inpit |= (grid >= a) & (grid <= b)
        blobs += [second(g["x"] / XY_STEP), second(g["y"] / XY_STEP), second(c["p"] * P_SCALE),
                  small(np.clip(np.round(g["speed"] / 2), 0, 255)), small(np.clip(np.round(g["throttle"]), 0, 100)),
                  (np.round(g["gear"]).astype(int).clip(0, 8) | (g["brake"] > 0.5).astype(int) << 4 | inpit << 5)
                  .astype("u1").tobytes()]
        d = c["info"]
        cut = lambda l: any(l["start"] < b and l["end"] > a for a, b in cuts)
        drivers.append(dict(
            code=d["driver"], name=f'{d["fn"]} {d["ln"]}', team=d["team"], number=str(d["dn"]), color=d["color"],
            finish=c["finish"], retired=c["retired"], pits=c["pits"],
            # end, lap time, position, tyre, tyre age, stint
            laps=[[round(float(clock(l["end"])), 3), None if cut(l) else l["time"], int(l["pos"]), l["tyre"], l["age"], l["stint"]]
                  for l in c["laps"] if l["done"]],
            tyre=[c["laps"][-1]["tyre"], c["laps"][-1]["age"], c["laps"][-1]["stint"]]))

    codes = [d["code"] for d in drivers]
    M = np.array([np.where(grid >= (c["retired"] or 1e9), -9, c["p"]) for c in built])
    at = lambda t: int(np.clip(M[:, min(int(t / DT), len(grid) - 1)].max(), 0, total - 1)) + 1
    ev = []
    # Lead changes count when the timing line confirms them, and are dated to the pass itself.
    cur = int(M[:, 0].argmax())
    for n in range(total):
        k, l = min(((k, c["laps"][n]) for k, c in enumerate(built) if len(c["laps"]) > n and c["laps"][n]["done"]),
                   key=lambda q: (q[1]["pos"], q[1]["end"]))
        if k != cur:
            j = int(clock(l["end"]) / DT)
            while j > 1 and M[k, j - 1] >= M[:, j - 1].max():
                j -= 1
            ev.append(dict(t=float(grid[j]), kind="lead", code=codes[k], lap=at(grid[j])))
            cur = k

    rain = []
    wt = clock(weather["wT"])
    for a, b, wet in zip(wt, np.r_[wt[1:], wt[-1]], weather["wR"]):
        if wet and b > 0 and a < clock(flag):
            if rain and a - rain[-1][1] < 90:
                rain[-1][1] = round(float(b), 1)
            else:
                rain.append([round(max(float(a), 0), 1), round(float(b), 1)])
    ev += [dict(t=a, kind="rain", lap=at(a)) for a, b in rain if a > 0]

    # Safety cars and red flags. Status codes: 4 safety car, 5 red, 6 virtual, 7 virtual ending.
    neutral, open_ = [], None
    if t := wet_start(load, info, racing):
        neutral.append(["sc", 0.0, round(float(clock(t)), 1)])
    ts = info["track_status"]
    for t, s in list(zip(ts["Time"], map(str, ts["Status"]))) + [(flag, "1")]:
        kind = {"4": "sc", "5": "red", "6": "vsc", "7": "vsc"}.get(s)
        if open_ and kind != open_[0]:
            a, b = round(max(float(clock(open_[1])), 0), 1), round(float(clock(min(t, flag))), 1)
            if b > a and open_[1] < flag:
                neutral.append([open_[0], a, b])
                if a > 0:
                    ev.append(dict(t=a, kind=open_[0], lap=at(a)))
            open_ = None
        if kind and not open_:
            open_ = (kind, t)
    ev += [dict(t=d["retired"], kind="retired", code=d["code"], lap=len(d["laps"]) + (0 if c["laps"][-1]["done"] else 1))
           for d, c in zip(drivers, built) if d["retired"] is not None]
    ev.sort(key=lambda e: e["t"])

    # Pit lane, drawn from the quickest ordinary stop.
    stops = []
    for c in built:
        for l, m in zip(c["laps"], c["laps"][1:]):
            if l["gps"] and m["gps"] and l["pin"] and m["pout"] and 10 < m["pout"] - l["pin"] < 90:
                stops.append((m["pout"] - l["pin"], l["pin"], m["pout"], l["tel"], m["tel"]))
    lane = []
    if stops:
        _, a, b, u, v = min(stops, key=lambda s: s[0])
        tt, xx, yy = (np.r_[u[k], v[k]] for k in ("time", "x", "y"))
        m = (tt > a - 1) & (tt < b + 1)
        lane = np.c_[xx[m], yy[m]]
        lane = np.round(lane[np.r_[True, np.hypot(*np.diff(lane, axis=0).T) > 40]]).astype(int).tolist()

    if lender:
        lane = lent["pitLane"]
    mt = info["session_info"]["Meeting"]
    # A race held away from home, such as "BAHRAIN GRAND PRIX IN MALAYSIA".
    away = re.search(r"GRAND PRIX IN ([A-Z ]+?) \d{4}$", mt.get("OfficialName", ""))
    country = away[1].title() if away else mt["Country"]["Name"]
    name = mt["Name"] + (f" in {country}" if away else "")
    meta = dict(
        id=rid, race=name, circuit=CIRCUIT_NAMES.get(mt["Circuit"]["ShortName"], mt["Circuit"]["ShortName"]), country=country,
        date=info["session_info"]["StartDate"][:10], totalLaps=total, dt=DT, samples=len(grid),
        progressScale=P_SCALE, xyStep=XY_STEP, lapLength=round(length),
        track=np.round(ref[::6]).astype(int).tolist(), pitLane=lane,
        corners=[[int(n), round(x), round(y)] for n, x, y in zip(corners["CornerNumber"], corners["X"], corners["Y"])],
        estimated=round(1 - float(np.mean([l["gps"] for l in everything])), 2), rain=rain, neutral=neutral, events=ev, drivers=drivers,
        dns=[dict(code=c["info"]["driver"], name=f'{c["info"]["fn"]} {c["info"]["ln"]}') for c in cars if not c["laps"]])
    meta["dns"] += [dict(code=k, name=v) for k, v in ABSENT.get(rid, {}).items() if k not in [d["code"] for d in meta["dns"]]]
    for d in meta["drivers"]:
        d["name"] = NAMES.get(d["name"], d["name"])
    fix_tyres(meta)
    if lent_speed is not None:
        meta["borrowed"] = int(lent["date"][:4])
    os.makedirs(out_dir, exist_ok=True)
    out = os.path.join(out_dir, rid)
    with open(out + ".json", "w", encoding="utf-8") as f:
        json.dump(meta, f, separators=(",", ":"), ensure_ascii=False)
    with open(out + ".race", "wb") as f:
        f.write(gzip.compress(b"".join(blobs), 9, mtime=0))
    kinds = [e["kind"] for e in ev]
    print(f'{rid}: {len(drivers)} cars, {total} laps, {os.path.getsize(out + ".race") // 1024} KB, '
          f'{os.path.getsize(out + ".json") // 1024} KB json, cut {sum(b - a for a, b in cuts):.0f}s, '
          + ", ".join(f"{k} {kinds.count(k)}" for k in dict.fromkeys(kinds)), flush=True)


if __name__ == "__main__":
    build(*sys.argv[1:5])
