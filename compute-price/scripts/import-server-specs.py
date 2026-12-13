#!/usr/bin/env python3
"""Read server metadata from one pinned Spare Cores data dump. Never extract the archive."""

import argparse
from collections import Counter
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import tarfile
from urllib.request import urlopen


REPO = "SpareCores/sc-data-dumps"
VENDORS = {"aws": "aws", "azure": "azure", "gcp": "gcp", "alicloud": "alibaba"}


def normalize(server, source_url):
    row = {
        "provider": VENDORS[server["vendor_id"]], "name": server["api_reference"],
        "vcpus": server["vcpus"], "ramGiB": server["memory_amount"] / 1024,
        "family": server.get("series") or server["family"], "cpuAllocation": server["cpu_allocation"],
        "architecture": server["cpu_architecture"], "status": server["status"], "sourceUrl": source_url,
    }
    if not row["name"] or not row["vcpus"] > 0 or not row["ramGiB"] > 0:
        raise ValueError(f"Invalid machine specifications at {source_url}")
    if server["accelerator_count"]:
        if server["accelerator_type"] == "GPU":
            row["gpuCount"] = server["accelerator_count"]
            if server["accelerator_model"]:
                row["gpu"] = server["accelerator_model"]
            if server["accelerator_memory_total"]:
                row["vramGiB"] = server["accelerator_memory_total"] / 1024
        else:
            # Unidentified accelerators must not leak into the CPU-only fit.
            row["acceleratorKind"] = "other"
    return row


def read_servers(stream, commit):
    records = {}
    with tarfile.open(fileobj=stream, mode="r|gz") as archive:
        for member in archive:
            path = Path(member.name)
            if not member.isfile() or len(path.parts) != 5 or path.suffix != ".json":
                continue
            root, data, table, vendor, _ = path.parts
            if (data, table) != ("data", "server") or vendor not in VENDORS:
                continue
            server = json.load(archive.extractfile(member))
            if root != f"sc-data-dumps-{commit}" or server["vendor_id"] != vendor:
                raise ValueError(f"Unexpected source for {member.name}")
            source_url = f"https://github.com/{REPO}/blob/{commit}/data/server/{vendor}/{path.name}"
            row = normalize(server, source_url)
            key = row["provider"], row["name"]
            if key in records:
                raise ValueError(f"Duplicate API reference {key}")
            records[key] = row
    if {key[0] for key in records} != set(VENDORS.values()):
        raise ValueError("Missing providers in server dump")
    return [records[key] for key in sorted(records)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--commit", required=True, help="Full sc-data-dumps Git SHA")
    parser.add_argument("--archive", type=Path, help="Optional local copy of the pinned .tar.gz")
    parser.add_argument("--output", type=Path, default=Path("data/sparecores-server-specs.json"))
    args = parser.parse_args()
    if not re.fullmatch(r"[a-f0-9]{40}", args.commit):
        parser.error("Expected a full Git SHA")
    url = f"https://codeload.github.com/{REPO}/tar.gz/{args.commit}"
    with (args.archive.open("rb") if args.archive else urlopen(url, timeout=60)) as stream:
        rows = read_servers(stream, args.commit)
    result = {
        "schemaVersion": 1, "retrievedAt": datetime.now(timezone.utc).isoformat(),
        "sourceRepository": f"https://github.com/{REPO}", "sourceCommit": args.commit,
        "license": "CC-BY-SA-4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
        "attribution": "Hardware metadata adapted from Spare Cores under CC BY-SA 4.0.",
        "changes": "Selected API identifiers, lifecycle, CPU and accelerator fields. Converted memory_amount and "
                   "accelerator_memory_total from MiB to GiB. Preserved fractional GPU counts.",
        "records": rows,
    }
    temporary = args.output.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(result, indent=2) + "\n")
    temporary.replace(args.output)
    print("Server specifications", dict(Counter(row["provider"] for row in rows)))


if __name__ == "__main__":
    main()
