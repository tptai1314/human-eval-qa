"""
Chuyen file CSV tai tu Google Sheets (tab KetQuaDanhGia_HE2_101 hoac KetQuaDanhGia_120)
thanh cac file human_ratings.json / human_ratings_<rater_id>.json y chang dinh dang goc cua annotate.html.
Ho tro tu dong ca ma HE2-001..HE2-101 va HE-001..HE-120.

Cach dung:
    python export_from_csv.py KetQuaDanhGia_HE2_101.csv
    python export_from_csv.py KetQuaDanhGia_HE2_101.csv --out ./exported_ratings
"""

import argparse
import csv
import json
import re
from datetime import datetime, timezone
from pathlib import Path

DEFAULT_ITEM_IDS = [f"HE2-{i:03d}" for i in range(1, 102)]


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Export Google Sheets CSV to exact annotate.html human_ratings JSON files."
    )
    parser.add_argument("csv_path", type=Path, help="Duong dan file CSV tai tu Google Sheets")
    parser.add_argument(
        "--out",
        type=Path,
        default=Path("exported_ratings"),
        help="Thu muc chua cac file JSON xuat ra (mac dinh: ./exported_ratings)",
    )
    args = parser.parse_args()

    args.out.mkdir(parents=True, exist_ok=True)
    used_names: dict[str, int] = {}
    exported = 0

    with args.csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        fieldnames = reader.fieldnames or []
        detected_ids = sorted(
            [c.strip() for c in fieldnames if re.fullmatch(r"HE\d*-\d+", c.strip())],
            key=lambda x: int(x.split("-")[1]),
        )
        item_ids = detected_ids or DEFAULT_ITEM_IDS

        for row in reader:
            rater_id = (row.get("Rater ID") or "rater_1").strip() or "rater_1"
            total_items = int(row.get("TongSoCau") or len(item_ids))

            exported_at = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
            raw_json_str = (row.get("Raw JSON") or "").strip()
            if raw_json_str:
                try:
                    parsed = json.loads(raw_json_str)
                    if isinstance(parsed, dict) and parsed.get("exported_at"):
                        exported_at = str(parsed["exported_at"])
                except json.JSONDecodeError:
                    pass

            ratings: dict[str, int] = {}
            for item_id in item_ids:
                val = (row.get(item_id) or "").strip()
                if val:
                    try:
                        score = int(float(val))
                        if 1 <= score <= 5:
                            ratings[item_id] = score
                    except ValueError:
                        pass

            out_obj = {
                "rater_id": rater_id,
                "exported_at": exported_at,
                "total_items": total_items,
                "rated_count": len(ratings),
                "ratings": ratings,
            }

            base = "human_ratings" if rater_id == "rater_1" else f"human_ratings_{rater_id}"
            filename = f"{base}.json"
            if filename in used_names:
                used_names[filename] += 1
                filename = f"{base}_{used_names[filename]}.json"
            else:
                used_names[filename] = 1

            out_path = args.out / filename
            out_path.write_text(
                json.dumps(out_obj, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            print(f"[OK] {out_path} ({len(ratings)}/{total_items})")
            exported += 1

    print(f"\nDa xuat {exported} file JSON chuan vao: {args.out.resolve()}")


if __name__ == "__main__":
    main()
