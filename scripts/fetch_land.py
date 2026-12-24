"""Download the shape and colour of the land round each circuit.

    pip install numpy rasterio mgrs
    python scripts/fetch_land.py <f1-circuits clone> land.pkl [circuit id ...]

height  Copernicus GLO-30, metres above sea level on a 30 m grid
colour  Copernicus Sentinel-2, the clearest picture of the last two summers, 10 m per pixel

Both are free to use with credit and are read straight from public buckets, only the part needed.
"""
import concurrent.futures as cf
import json, os, pickle, re, sys, urllib.request
import mgrs
import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.warp import transform_bounds, reproject
from rasterio.windows import from_bounds

REACH = 0.034  # degrees of latitude round the middle, about 3.8 km
SIZE = 760  # pixels, about 10 m each
YEARS = (2025, 2024)
TILES = "https://elevation-tiles-prod.s3.amazonaws.com/geotiff/12/"  # Terrain Tiles, for places GLO-30 leaves out
HEIGHT = "https://copernicus-dem-30m.s3.amazonaws.com/"
SCENES = "https://sentinel-cogs.s3.us-west-2.amazonaws.com/"
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MAX_RETRY="4", GDAL_HTTP_RETRY_DELAY="1",
                  CURL_CA_BUNDLE=os.environ.get("CURL_CA_BUNDLE") or os.environ.get("SSL_CERT_FILE") or "")
if not os.environ["CURL_CA_BUNDLE"]:
    del os.environ["CURL_CA_BUNDLE"]


def read(url, box, bands, how, size=SIZE):
    """The part of a remote picture inside `box`, on an even grid of degrees with north at the top."""
    with rasterio.open("/vsicurl/" + url) as src:
        out = np.zeros((len(bands), size, size), np.float32)
        x0, y0, x1, y1 = transform_bounds("EPSG:4326", src.crs, *box)
        edge = 4 * src.res[0]
        w = from_bounds(x0 - edge, y0 - edge, x1 + edge, y1 + edge, src.transform).round_offsets().round_lengths()
        data = src.read(bands, window=w, boundless=True, fill_value=0).astype(np.float32)
        reproject(data, out, src_transform=src.window_transform(w), src_crs=src.crs, dst_crs="EPSG:4326",
                  dst_transform=rasterio.transform.from_bounds(*box, size, size), resampling=how)
        return out


def heights(box):
    out = np.zeros((SIZE, SIZE), np.float32)
    for lat in range(int(np.floor(box[1])), int(np.floor(box[3])) + 1):
        for lon in range(int(np.floor(box[0])), int(np.floor(box[2])) + 1):
            name = f"Copernicus_DSM_COG_10_{'NS'[lat < 0]}{abs(lat):02d}_00_{'EW'[lon < 0]}{abs(lon):03d}_00_DEM"
            try:
                part = read(f"{HEIGHT}{name}/{name}.tif", box, [1], Resampling.bilinear)[0]
            except rasterio.errors.RasterioIOError:
                continue  # open sea has no file, and nor have a few countries
            out = np.where(part != 0, part, out)
    if not out.any():
        n = 2 ** 12
        row = lambda lat: int((1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * n)
        for x in range(int((box[0] + 180) / 360 * n), int((box[2] + 180) / 360 * n) + 1):
            for y in range(row(box[3]), row(box[1]) + 1):
                part = read(f"{TILES}{x}/{y}.tif", box, [1], Resampling.bilinear)[0]
                out = np.where((part != 0) & (part > -400), part, out)
    return out


def folders(prefix):
    page = urllib.request.urlopen(f"{SCENES}?list-type=2&delimiter=/&prefix={prefix}", timeout=40).read().decode()
    return re.findall(r"<Prefix>([^<]+/)</Prefix>", page)[1:]


def colours(lon, lat, box):
    """The pictures come in square tiles, and a circuit can lie across the seam of up to four."""
    corner = lambda x, y: mgrs.MGRS().toMGRS(y, x, MGRSPrecision=0)
    out = np.zeros((SIZE, SIZE, 3), np.uint8)
    for tile in dict.fromkeys([corner(lon, lat), *(corner(box[i], box[j]) for i in (0, 2) for j in (1, 3))]):
        part = clearest(tile, lat, box)
        if part is not None:
            out = np.where(out.max(2, keepdims=True) == 0, part, out)
        if (out.max(2) > 0).mean() > 0.998:
            break
    return out


def clearest(tile, lat, box):
    zone, band, square = str(int(tile[:-3])), tile[-3], tile[-2:]
    months = (5, 6, 7, 8) if lat > 25 else (11, 12, 1, 2) if lat < -15 else (1, 2, 3, 6, 7, 11, 12)
    scenes = [s for y in YEARS for m in months for s in folders(f"sentinel-s2-l2a-cogs/{zone}/{band}/{square}/{y}/{m}/")]

    def cloudy(scene):
        try:  # classes 3, 8, 9, 10: shadow, clouds, haze. 0: outside the picture
            what = read(f"{SCENES}{scene}SCL.tif", box, [1], Resampling.nearest, 120)[0]
            return float(np.isin(what, (0, 1, 3, 8, 9, 10, 11)).mean()), scene
        except rasterio.errors.RasterioIOError:
            return 1.0, scene

    with cf.ThreadPoolExecutor(12) as pool:
        ranked = sorted(pool.map(cloudy, scenes))
    if not ranked or ranked[0][0] == 1:
        return None
    # The middle of the clearest few takes out what is left of clouds, cars and shadows.
    best = [read(f"{SCENES}{s}TCI.tif", box, [1, 2, 3], Resampling.bilinear) for _, s in ranked[:5]]
    return np.median(best, axis=0).transpose(1, 2, 0).clip(0, 255).astype(np.uint8)


def one(job):
    name, path = job
    points = np.array(json.load(open(path))["features"][0]["geometry"]["coordinates"], float)[:, :2]
    lon, lat = (points.min(0) + points.max(0)) / 2
    wide = REACH / np.cos(np.radians(lat))
    box = (lon - wide, lat - REACH, lon + wide, lat + REACH)
    high = heights(box)
    colour = colours(lon, lat, box)
    print(f"{name}  {high.min():.0f} to {high.max():.0f} m  picture {(colour.max(2) > 0).mean():.1%} complete", flush=True)
    return name, dict(box=box, high=high, colour=colour)


if __name__ == "__main__":
    maps, out_file, *only = sys.argv[1:]
    jobs = [(f[:-8], f"{maps}/circuits/{f}") for f in sorted(os.listdir(maps + "/circuits")) if f.endswith(".geojson")]
    done = pickle.load(open(out_file, "rb")) if os.path.exists(out_file) else {}
    for name, data in map(one, [j for j in jobs if not only or j[0] in only]):
        done[name] = data
        pickle.dump(done, open(out_file, "wb"))
