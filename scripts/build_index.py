"""Rebuild public/data/index.json, the list behind the race picker, from the race files."""
import glob, json, os, sys

# Raced but left out, because the feed contradicts itself. Kept here so round numbers stay right.
OMITTED = [dict(season=2026, date="2026-10-04")]  # Bahrain Grand Prix

folder = sys.argv[1] if len(sys.argv) > 1 else "public/data"
races = []
for path in glob.glob(os.path.join(folder, "[0-9]*.json")):
    m = json.load(open(path, encoding="utf-8"))
    races.append(dict(id=m["id"], season=int(m["date"][:4]), round=0, race=m["race"], circuit=m["circuit"], date=m["date"]))
races.sort(key=lambda r: r["date"])
for r in races:
    r["round"] = 1 + sum(q["season"] == r["season"] and q["date"] < r["date"] for q in races + OMITTED)
with open(os.path.join(folder, "index.json"), "w", encoding="utf-8") as f:
    f.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in races) + "\n]\n")
print(len(races), "races")
