"""Convert one race of raw TracingInsights telemetry into the compact file the app loads.

    python scripts/build_race.py "<path>/British Grand Prix/Race" public/data/silverstone-2024

Writes <out>.json (drivers, laps, stints, weather, events) and <out>.race (gzipped
binary car samples). Layout of the binary, little endian, per car in driver order:
    int16 x[n], int16 y[n]   position, delta coded, 0.1 m
    int16 p[n]               progress in laps * 20000, delta coded
    uint8 speed[n]           km/h / 2
    uint8 throttle[n]        percent
    uint8 flags[n]           gear | brake << 4 | in pit lane << 5
"""
import gzip, json, os, sys
import numpy as np

DT = 0.5
P_SCALE = 20000
num = lambda v: v if isinstance(v, (int, float)) else None


def main(src, out):
    load = lambda *p: json.load(open(os.path.join(src, *p)))
    info, corners, weather = load("session_info.json"), load("corners.json"), load("weather.json")
    t0, total = info["session_start_time"], info["total_laps"]

    cars = []
    for d in load("drivers.json")["drivers"]:
        code = d["driver"]
        L = load(code, "laptimes.json")
        if all(num(p) is None for p in L["pos"]):
            cars.append(dict(info=d, L=L, dns=True))
            continue
        tel = []
        for lap in L["lap"]:
            t = load(code, f"{lap}_tel.json")
            tel.append({k: np.array(t.get("tel", t)[k], float) for k in
                        ("time", "x", "y", "speed", "throttle", "gear", "brake")})
        cars.append(dict(info=d, L=L, tel=tel, dns=False))
    racing = [c for c in cars if not c["dns"]]

    # Reference line: the fastest lap that did not touch the pit lane.
    best = None
    for c in racing:
        for i, lt in enumerate(c["L"]["time"]):
            if num(lt) and num(c["L"]["pin"][i]) is None and num(c["L"]["pout"][i]) is None:
                if best is None or lt < best[0]:
                    best = (lt, c, i)
    r = best[1]["tel"][best[2]]
    pts = np.c_[r["x"], r["y"]]
    pts = np.vstack([pts, pts[:1]])
    pts = pts[np.r_[True, np.hypot(*np.diff(pts, axis=0).T) > 0]]
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]
    N = 2400
    u = np.linspace(0, 1, N, endpoint=False)
    ref = np.c_[np.interp(u * s[-1], s, pts[:, 0]), np.interp(u * s[-1], s, pts[:, 1])]

    def project(x, y, guess):
        """Nearest reference index near where the car is expected to be."""
        win = np.arange(-160, 161)
        idx = (np.round(guess * N).astype(int)[:, None] + win)
        q = ref[idx % N]
        k = np.argmin((q[..., 0] - x[:, None]) ** 2 + (q[..., 1] - y[:, None]) ** 2, axis=1)
        return idx[np.arange(len(x)), k] / N

    end = max(c["L"]["sesT"][-1] for c in racing) - t0
    grid = np.arange(int(np.ceil(end / DT)) + 2) * DT
    blobs, drivers, prog = [], [], {}

    for c in racing:
        L, code = c["L"], c["info"]["driver"]
        T, P, cols = [], [], {k: [] for k in ("x", "y", "speed", "throttle", "gear", "brake")}
        for i, t in enumerate(c["tel"]):
            a, b = L["lST"][i] - t0, L["sesT"][i] - t0
            dist = np.r_[0, np.cumsum(t["speed"][1:] / 3.6 * np.diff(t["time"]))]
            first = i == 0
            retired = i == len(c["tel"]) - 1 and L["lap"][i] < total - 5
            if first:  # the grid sits past the timing line, so start from where the car is
                s0 = np.argmin(np.hypot(ref[:300, 0] - t["x"][0], ref[:300, 1] - t["y"][0])) / N
                guess = s0 + (1 - s0) * dist / dist[-1]
            else:
                guess = dist / dist[-1]
            p = np.maximum.accumulate(project(t["x"], t["y"], guess))
            # Pin both ends of the lap to the official timing line crossing.
            lo = p[0] if first else 0.0
            p = lo + (p - p[0]) / (p[-1] - p[0]) * (1 - lo)
            T.append(a + t["time"] * (b - a) / t["time"][-1])
            P.append(i + p)
            for k in cols:
                cols[k].append(t[k])
        T, P = np.concatenate(T), np.concatenate(P)
        keep = np.r_[True, np.diff(T) > 0]
        g = {k: np.interp(grid, T[keep], np.concatenate(v)[keep]) for k, v in cols.items()}
        p = np.maximum.accumulate(np.interp(grid, T[keep], P[keep]))

        pins = [(v - t0) for v in L["pin"] if num(v)]
        pouts = [(v - t0) for v in L["pout"] if num(v)]
        pits = []
        if pouts and (not pins or pouts[0] < pins[0]):  # pit lane start
            pits.append([0, round(pouts[0], 1)])
            p[grid < pouts[0]] = 0
            pouts = pouts[1:]
        for i, v in enumerate(pins):
            pits.append([round(v, 1), round(pouts[i], 1) if i < len(pouts) else round(float(grid[-1]), 1)])
        inpit = np.zeros(len(grid), int)
        for a, b in pits:
            inpit |= (grid >= a) & (grid <= b)

        prog[code] = p
        delta = lambda v: np.diff(np.round(v).astype(int), prepend=0)
        for v in (g["x"], g["y"], p * P_SCALE):
            dv = delta(v)
            assert np.abs(dv).max() < 32768
            blobs.append(dv.astype("<i2").tobytes())
        blobs.append(np.clip(np.round(g["speed"] / 2), 0, 255).astype("u1").tobytes())
        blobs.append(np.clip(np.round(g["throttle"]), 0, 100).astype("u1").tobytes())
        flags = np.round(g["gear"]).astype(int).clip(0, 8) | (g["brake"] > 0.5).astype(int) << 4 | inpit << 5
        blobs.append(flags.astype("u1").tobytes())

        out_of_race = L["lap"][-1] < total * 0.9
        stop = round(L["sesT"][-1] - t0, 3)
        drivers.append(dict(
            code=code, name=f'{c["info"]["fn"]} {c["info"]["ln"]}', team=c["info"]["team"],
            number=c["info"]["dn"], color="#" + c["info"]["tc"],
            finish=None if out_of_race else stop, retired=stop if out_of_race else None,
            pits=pits,
            laps=[dict(end=round(L["sesT"][i] - t0, 3), time=num(L["time"][i]), pos=int(L["pos"][i]),
                       tyre=L["compound"][i][0], age=int(L["life"][i]), stint=int(L["stint"][i]))
                  for i in range(len(L["lap"]))]))

    # Events: rain, lead changes that last, retirements.
    ev, rain = [], []
    wt = np.array(weather["wT"]) - t0
    for a, wet in zip(wt, weather["wR"]):
        if wet and (rain and a - rain[-1][1] < 90):
            rain[-1][1] = round(float(a), 1)
        elif wet:
            rain.append([round(float(a), 1), round(float(a), 1)])
    rain = [[max(a, 0), b] for a, b in rain if b > 0]
    codes = [d["code"] for d in drivers]
    M = np.array([prog[k] for k in codes])
    lead = M.argmax(0)
    cur, i = lead[20], 20
    stop_i = int(min(d["finish"] for d in drivers if d["finish"]) / DT)
    hold = int(12 / DT)
    while i < stop_i:
        if lead[i] != cur and (lead[i:min(i + hold, stop_i)] == lead[i]).all():
            cur = lead[i]
            ev.append(dict(t=float(grid[i]), kind="lead", code=codes[cur], lap=int(M[cur, i]) + 1))
        i += 1
    for a, b in rain:
        ev.append(dict(t=a, kind="rain", lap=int(M[:, int(a / DT)].max()) + 1))
    for d in drivers:
        if d["retired"]:
            ev.append(dict(t=d["retired"], kind="retired", code=d["code"], lap=len(d["laps"])))
    ev.sort(key=lambda e: e["t"])

    # Pit lane drawn from the winner's first stop.
    w = next(c for c in racing if c["L"]["pos"][-1] == 1)
    a, b = next(p for d in drivers if d["code"] == w["info"]["driver"] for p in d["pits"])
    lt = [(w["L"]["lST"][i] - t0 + t["time"], t["x"], t["y"]) for i, t in enumerate(w["tel"])]
    tt, xx, yy = (np.concatenate([q[k] for q in lt]) for k in range(3))
    m = (tt > a - 1) & (tt < b + 1)
    lane = np.c_[xx[m], yy[m]]
    lane = lane[np.r_[True, np.hypot(*np.diff(lane, axis=0).T) > 5]]

    mt = info["session_info"]["Meeting"]
    meta = dict(
        race=f'{mt["Name"]} {info["session_info"]["StartDate"][:4]}', circuit=mt["Circuit"]["ShortName"],
        date=info["session_info"]["StartDate"][:10], totalLaps=total, dt=DT, samples=len(grid),
        progressScale=P_SCALE, lapLength=round(float(s[-1]) / 10),
        track=np.round(ref[::4]).astype(int).tolist(), pitLane=np.round(lane).astype(int).tolist(),
        corners=[dict(n=n, x=round(x), y=round(y)) for n, x, y in
                 zip(corners["CornerNumber"], corners["X"], corners["Y"])],
        rain=rain, events=ev, drivers=drivers,
        weather=[[round(float(a)), x, y] for a, x, y in zip(wt, weather["wAT"], weather["wTT"]) if a > -60],
        dns=[dict(code=c["info"]["driver"], name=f'{c["info"]["fn"]} {c["info"]["ln"]}', team=c["info"]["team"],
                  color="#" + c["info"]["tc"]) for c in cars if c["dns"]])
    json.dump(meta, open(out + ".json", "w"), separators=(",", ":"), ensure_ascii=False)
    raw = b"".join(blobs)
    open(out + ".race", "wb").write(gzip.compress(raw, 9, mtime=0))
    print("reference lap", best[1]["info"]["driver"], best[1]["L"]["lap"][best[2]], best[0], "length", meta["lapLength"], "m")
    print("samples", len(grid), "raw", len(raw), "gz", os.path.getsize(out + ".race"), "json", os.path.getsize(out + ".json"))
    print("rain", rain); [print(e) for e in ev]
    print("start order", [codes[k] for k in np.argsort(-M[:, 0])])


main(*sys.argv[1:3])
