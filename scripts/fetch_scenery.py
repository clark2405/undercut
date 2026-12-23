"""Download what surrounds each circuit from Overture Maps (OpenStreetMap data, ODbL).

    pip install pyarrow
    python scripts/fetch_scenery.py <f1-circuits clone> scenery.pkl 2026-12-16.0

The last argument is an Overture release: https://docs.overturemaps.org/release-calendar/
The dataset is hundreds of GB, so this reads only the file footers, then only the row
groups that touch a circuit. It takes two or three minutes.
"""
import glob, io, json, pickle, re, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import pyarrow.compute as pc
import pyarrow.parquet as pq

HOST = "https://overturemaps-us-west-2.s3.amazonaws.com/"
TYPES = ("base/type=land", "base/type=land_use", "base/type=water", "base/type=infrastructure", "buildings/type=building",
         "buildings/type=building_part", "places/type=place", "transportation/type=segment")
COLUMNS = ("id", "geometry", "subtype", "class", "names", "height", "min_height", "num_floors", "building_id", "has_parts",
           "road_flags", "width_rules", "roof_shape", "roof_height", "roof_color", "roof_direction", "facade_color", "facade_material", "categories", "source_tags")
MARGIN = 0.006  # degrees, about 500 m
FAR = 0.025  # degrees, about 2.5 km, for what can be seen from a distance
TALL = 40  # metres


class Remote(io.RawIOBase):
    """A read-only remote file that fetches just the bytes asked for."""

    def __init__(self, key, size):
        self.url, self.size, self.at = HOST + key, size, 0

    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.at

    def seek(self, offset, whence=0):
        self.at = offset + (0, self.at, self.size)[whence]
        return self.at

    def read(self, n=-1):
        n = self.size - self.at if n < 0 else min(n, self.size - self.at)
        if n <= 0:
            return b""
        ask = urllib.request.Request(self.url, headers={"Range": f"bytes={self.at}-{self.at + n - 1}"})
        for attempt in range(4):
            try:
                data = urllib.request.urlopen(ask, timeout=40).read()
                break
            except OSError:
                if attempt == 3:
                    raise
                time.sleep(1 + attempt)
        self.at += len(data)
        return data

    def readinto(self, buffer):
        data = self.read(len(buffer))
        buffer[:len(data)] = data
        return len(data)


def listing(prefix):
    out, token = [], ""
    while True:
        more = "&continuation-token=" + urllib.parse.quote(token, safe="") if token else ""
        page = urllib.request.urlopen(f"{HOST}?list-type=2&prefix={prefix}{more}", timeout=40).read().decode()
        out += [(k, int(n)) for k, n in re.findall(r"<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>", page)]
        token = (re.findall(r"<NextContinuationToken>([^<]+)", page) or [""])[0]
        if not token:
            return out


def main(circuits, out_file, release):
    boxes = {}
    for path in glob.glob(circuits + "/circuits/*.geojson"):
        f = json.load(open(path, encoding="utf-8"))["features"][0]
        x0, y0, x1, y1 = f["bbox"]
        boxes[f["properties"]["id"]] = (x0 - FAR, y0 - FAR, x1 + FAR, y1 + FAR)

    def wanted(row, c, x, y):
        """Everything near the circuit, and further out only what stands out."""
        a, b, d, e = boxes[c]
        rim = FAR - MARGIN
        if a + rim <= x <= d - rim and b + rim <= y <= e - rim:
            return True
        named = bool((row.get("names") or {}).get("primary"))
        kind = row["type"]
        return (kind == "building_part" or (kind == "building" and (named or row["has_parts"] or (row["height"] or 0) >= TALL))
                or (kind == "infrastructure" and named) or kind == "water")

    def row_groups(file):
        meta = pq.ParquetFile(Remote(*file)).metadata
        names = [meta.schema.column(i).path for i in range(meta.num_columns)]
        found = []
        for g in range(meta.num_row_groups):
            stat = {k: meta.row_group(g).column(names.index("bbox." + k)).statistics for k in ("xmin", "xmax", "ymin", "ymax")}
            near = [c for c, (x0, y0, x1, y1) in boxes.items()
                    if stat["xmin"].min <= x1 and stat["xmax"].max >= x0 and stat["ymin"].min <= y1 and stat["ymax"].max >= y0]
            if near:
                found.append((*file, g, near))
        return found

    def rows(job):
        key, size, g, near = job
        kind = re.search(r"type=(\w+)/", key)[1]
        file = pq.ParquetFile(Remote(key, size), pre_buffer=True)
        box = file.read_row_group(g, columns=["bbox"])["bbox"].combine_chunks()
        x0, x1, y0, y1 = (box.field(k) for k in ("xmin", "xmax", "ymin", "ymax"))
        masks = {}
        for c in near:
            a, b, d, e = boxes[c]
            m = pc.and_(pc.and_(pc.less_equal(x0, d), pc.greater_equal(x1, a)), pc.and_(pc.less_equal(y0, e), pc.greater_equal(y1, b)))
            if pc.any(m).as_py():
                masks[c] = m
        if not masks:
            return []
        table = file.read_row_group(g, columns=[c for c in COLUMNS if c in file.schema_arrow.names])
        found = []
        for c, m in masks.items():
            left, low = x0.filter(m).to_pylist(), y0.filter(m).to_pylist()
            rows = (dict(r, type=kind) for r in table.filter(m).to_pylist())
            found += [(c, r) for r, x, y in zip(rows, left, low) if wanted(r, c, x, y)]
        return found

    out = {c: [] for c in boxes}
    with ThreadPoolExecutor(16) as pool:
        files = [f for t in TYPES for f in listing(f"release/{release}/theme={t}/")]
        jobs = [j for found in pool.map(row_groups, files) for j in found]
        print(len(files), "files,", len(jobs), "row groups near a circuit")
        for found in pool.map(rows, jobs):
            for c, r in found:
                out[c].append(r)
    pickle.dump(out, open(out_file, "wb"))
    print(sum(map(len, out.values())), "features")


if __name__ == "__main__":
    main(*sys.argv[1:])
