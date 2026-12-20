"""Verify independent CSV/JSON sources and optional original archive bytes."""
import csv
import json
import hashlib
import pathlib
import sys
import zipfile

root = pathlib.Path(__file__).resolve().parents[1] / "public/materials"
data = json.loads((root / "order.json").read_text(encoding="utf-8"))
with (root / "positions.csv").open(encoding="utf-8-sig") as stream:
    rows = list(csv.DictReader(stream))
assert len(rows) == len(data["items"]) == data["totalCount"] == 10
for item, row in zip(data["items"], rows):
    assert set(item) == set(row)
    for key, value in item.items():
        assert row[key] == ("" if value is None else str(value)), (item["id"], key)
    if item["status"] == "matched":
        assert item["quantity"] * item["unitPriceKopecks"] == item["lineTotalKopecks"]
    else:
        assert all(item[k] is None for k in ("supplierName", "supplierSku", "unitPriceKopecks", "lineTotalKopecks", "shippingEta"))
assert sum(i["status"] == "matched" for i in data["items"]) == data["processedCount"] == 9
assert sum(i["lineTotalKopecks"] or 0 for i in data["items"]) == data["totalKopecks"] == 13178600
assert (root / "invoice-demo.pdf").read_bytes().startswith(b"%PDF-")
if len(sys.argv) > 1:
    with zipfile.ZipFile(sys.argv[1]) as archive:
        for name in ("order.json", "positions.csv", "invoice-demo.pdf"):
            assert archive.read(name) == (root / name).read_bytes(), name
        assert archive.read("brief.md") == (root.parent.parent / "docs/brief.md").read_bytes()
    print("All four original files match byte-for-byte.")
for file in sorted(root.iterdir()):
    print(hashlib.sha256(file.read_bytes()).hexdigest(), file.name)
print("PASS: 10 lines, 9 matched, 1 pending, 13178600 kopecks.")
