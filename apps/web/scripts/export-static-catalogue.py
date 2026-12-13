"""Extract only the public catalogue from a private Convex snapshot ZIP."""

import argparse
import json
import re
from pathlib import Path
from zipfile import ZipFile


def read_table(snapshot, name):
    with snapshot.open(f"{name}/documents.jsonl") as documents:
        return [json.loads(line) for line in documents if line.strip()]


def export_catalogue(snapshot_path, output_path, include_ui_data=False):
    with ZipFile(snapshot_path) as snapshot:
        categories = {
            row["_id"]: {key: row[key] for key in ("_id", "slug", "name", "description", "icon", "color", "order") if key in row}
            for row in read_table(snapshot, "categories")
        }
        tags = {
            row["_id"]: {"_id": row["_id"], "slug": row["slug"], "name": row["name"]}
            for row in read_table(snapshot, "tags")
        }
        versions = {row["_id"]: row for row in read_table(snapshot, "soulVersions")}
        catalogue = {}
        for soul in read_table(snapshot, "souls"):
            if soul.get("softDeletedAt") is not None or soul.get("moderationStatus", "active") != "active":
                continue
            handle, slug = soul.get("ownerHandle", ""), soul["slug"]
            if not all(re.fullmatch(r"[a-z0-9_-]+", part) for part in (handle, slug)):
                raise ValueError(f"Invalid public route: {handle}/{slug}")
            route = f"{handle}/{slug}"
            if route in catalogue:
                raise ValueError(f"Duplicate public route: {route}")
            version = versions[soul["latestVersionId"]]
            if version["soulId"] != soul["_id"] or not version["content"].strip() or version.get("files"):
                raise ValueError(f"Unsupported or missing content for {route}")
            catalogue[route] = {
                "handle": handle,
                "slug": slug,
                "name": soul["name"],
                "tagline": soul["tagline"],
                "description": soul.get("description"),
                "category": categories.get(soul.get("categoryId")),
                "tags": [tags[tag_id] for tag_id in soul.get("tagIds", []) if tag_id in tags],
                "featured": soul.get("featured", False),
                "updatedAt": soul["updatedAt"],
                "content": version["content"],
            }
            if include_ui_data:
                catalogue[route].update({
                    "_id": soul["_id"],
                    "stats": soul["stats"],
                    "trendingScore": soul.get("trendingScore", 0),
                    "createdAt": soul["createdAt"],
                    "relatedSoulIds": soul.get("relatedSoulIds", []),
                    "forkedFromId": soul.get("forkedFromId"),
                })

    if not catalogue:
        raise ValueError("The snapshot contains no publishable souls.")
    with output_path.open("x", encoding="utf-8") as output:
        json.dump([catalogue[route] for route in sorted(catalogue)], output, ensure_ascii=False)
    print(f"Exported {len(catalogue)} public souls.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--include-ui-data", action="store_true")
    args = parser.parse_args()
    export_catalogue(args.snapshot, args.output, args.include_ui_data)
