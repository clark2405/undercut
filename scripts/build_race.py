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

DT = 0.5
P_SCALE = 20000
XY_STEP = 4
N = 2400  # points on the reference line
CIRCUIT_NAMES = {"Kuala Lumpur": "Sepang"}  # the feed uses the city
TYRES = dict(SOFT="S", MEDIUM="M", HARD="H", INTERMEDIATE="I", WET="W")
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
    """Nearest point on the reference line, near where the car is expected to be."""
    win = np.arange(-160, 161)
    idx = np.round(guess * N).astype(int)[:, None] + win
    q = ref[idx % N]
    k = np.argmin((q[..., 0] - x[:, None]) ** 2 + (q[..., 1] - y[:, None]) ** 2, axis=1)
    return idx[np.arange(len(x)), k] / N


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


def lap_progress(ref, length, lap):
    """Fraction of the lap at each sample, tied to the timing line where the car crossed it."""
    t = lap["tel"]
    dist = np.r_[0, np.cumsum(t["speed"][1:] / 3.6 * np.diff(t["time"]))]
    s0 = 0.0
    if lap["fresh"] and lap["gps"]:  # on the grid, or in the queue after a red flag: start from where it stands
        near = np.arange(-300, 300)
        q = ref[near % N]
        s0 = near[np.argmin(np.hypot(q[:, 0] - t["x"][0], q[:, 1] - t["y"][0]))] / N
    span = dist[-1] / (1 - s0) if lap["done"] and dist[-1] > length / 2 else length
    p = s0 + dist / span
    if lap["gps"]:
        # Position samples arrive late and sometimes repeat, so they only steer the
        # speed-based distance, averaged over about three seconds.
        # The median ignores samples that jump; the mean removes the steps it leaves.
        drift = project(ref, t["x"], t["y"], p) - p
        windows = lambda v, k: np.lib.stride_tricks.sliding_window_view(np.pad(v, k // 2, mode="edge"), k)
        p = p + windows(np.median(windows(drift, 21), axis=1), 9).mean(axis=1)
    p = np.maximum.accumulate(p)
    if not lap["done"]:
        return np.minimum(s0 + p - p[0], 0.999)
    if p[-1] - p[0] < 1e-6:
        return np.linspace(s0, 1, len(p))
    return s0 + (p - p[0]) / (p[-1] - p[0]) * (1 - s0)


def tie_to_sectors(racing):
    """Warp every lap so all cars reach the two sector lines at the same progress.

    Position samples lag by a few tenths, differently for each car. That is enough to
    swap two cars running nose to tail, so use the official sector times as anchors.
    """
    laps = [l for c in racing for l in c["laps"]]
    seen = [[], []]
    for l in laps:
        for k, t in enumerate(l["sectors"]):
            ok = t is not None and l["start"] < t < l["end"] and l["done"] and not l["fresh"]
            l["at"] = l.get("at", []) + [float(np.interp(t, l["tel"]["time"], l["p"])) if t is not None else None]
            if ok:
                seen[k].append(l["at"][-1])
    line = [float(np.median(v)) if len(v) > 50 else None for v in seen]
    for l in laps:
        lo, hi = l["p"][0], l["p"][-1]
        src, dst = [lo], [lo]
        for k in (0, 1):
            a = l["at"][k]
            if line[k] is None or a is None or not l["start"] < l["sectors"][k] < l["end"]:
                continue
            if abs(a - line[k]) < 0.02 and a > src[-1] and line[k] > dst[-1]:
                src.append(a), dst.append(line[k])
        if hi > src[-1] and hi > dst[-1]:
            src.append(hi), dst.append(hi)
            l["p"] = np.interp(l["p"], src, dst)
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
            l["p"] = lap_progress(ref, length, l)
    tie_to_sectors(racing)
    for l in everything:
        if not l["gps"]:  # no positions for this lap: place the car on the line by its progress
            at = l["p"] % 1 * N
            for k, col in enumerate(("x", "y")):
                l["tel"][col] = np.interp(at, np.arange(N + 1), np.r_[ref[:, k], ref[0, k]])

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
