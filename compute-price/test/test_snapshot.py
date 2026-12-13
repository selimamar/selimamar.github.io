"""Independent, read-only checks of the saved analysis using only Python's standard library."""

import json
import math
import re
import unittest
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path
from statistics import fmean, median

ROOT = Path(__file__).resolve().parents[1]


def load(name):
    return json.loads((ROOT / f"data/{name}.json").read_text(encoding="utf-8"))


def fit_cpu(rows, feature="cpuScore"):
    """Solve the two centered normal equations directly, independently of the JS QR solver."""
    x = [math.log(r["ramGiB"]) for r in rows]
    y = [math.log(r[feature]) for r in rows]
    z = [math.log(r["hourlyUsd"]) for r in rows]

    def cov(a, b):
        ma, mb = fmean(a), fmean(b)
        return fmean((u - ma) * (v - mb) for u, v in zip(a, b))

    xx, xy, yy, xz, yz = cov(x, x), cov(x, y), cov(y, y), cov(x, z), cov(y, z)
    det = xx * yy - xy * xy
    a = (xz * yy - yz * xy) / det
    b = (yz * xx - xz * xy) / det
    scale = math.exp(fmean(z) - a * fmean(x) - b * fmean(y))
    return lambda r: scale * r["ramGiB"] ** a * r[feature] ** b


def bandwidth(row):
    return row["gpuCount"] * row["bandwidthPerGpuGBps"]


def fit_gpu(host, rows):
    """Check the constrained one-variable minimum by gridding then refining the best interval."""
    sizes = Counter(r["modelFamily"] for r in rows)
    data = [(host(r), bandwidth(r), r["hourlyUsd"], sizes[r["modelFamily"]]) for r in rows]

    def loss(k):
        return math.fsum(math.log((h + k * b) / p) ** 2 / n for h, b, p, n in data)

    step = max(p / b for _, b, p, _ in data) / 256
    best = min(range(257), key=lambda i: loss(i * step))
    left, right = max(0, best - 1) * step, (best + 1) * step
    for _ in range(70):
        a, b = (2 * left + right) / 3, (left + 2 * right) / 3
        if loss(a) < loss(b):
            right = b
        else:
            left = a
    return min([0, (left + right) / 2], key=loss)


def fold_key(name):
    # Same published family ordering, independent implementation of FNV-1a.
    value = 2166136261
    for character in name:
        value = ((value ^ ord(character)) * 16777619) & 0xffffffff
    return value, name


class Snapshot(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.catalog = load("price-catalog")
        cls.experiments = load("experiments")
        cls.resources = load("gpu-resource-experiments")
        cls.cpu = cls.experiments["cpu"]["displayed"]
        cls.gpu = next(v for v in cls.resources["singleResourceComparison"]["variants"]
                       if v["id"] == "gpu-bandwidth-linear")
        cls.hosts = cls.cpu["rows"]
        cls.machines = cls.resources["rows"]
        cls.ref = load("reference-machine")

    def close(self, actual, saved, tolerance=1e-10):
        self.assertTrue(math.isclose(actual, saved, abs_tol=1e-12, rel_tol=tolerance),
                        f"{actual} differs from saved {saved}")

    def test_catalog(self):
        rows = self.catalog["instances"]
        self.assertEqual(len(rows), len({r["id"] for r in rows}))
        self.assertEqual(len(rows), len({(r["provider"], r["name"].lower()) for r in rows}))
        providers = {p["id"]: p for p in self.catalog["providers"]}
        self.assertEqual(Counter(r["provider"] for r in rows),
                         Counter({k: v["instanceCount"] for k, v in providers.items()}))
        for r in rows:
            self.assertTrue(math.isfinite(r["hourlyUsd"]) and r["hourlyUsd"] > 0)
            self.assertIn(r["billingKind"], ("on-demand", "on-demand-composed"))
            self.assertTrue(r["priceSourceUrl"].startswith("https://"))
            observed = datetime.fromisoformat(r["observedAt"])
            self.assertLessEqual(observed, datetime.fromisoformat(providers[r["provider"]]["lastSuccessAt"]))
            for key in ("pricePublishedAt", "priceEffectiveAt"):
                if r.get(key):
                    self.assertLessEqual(datetime.fromisoformat(r[key]), observed)
            if r["billingKind"] == "on-demand-composed":
                self.close(sum(p["hourlyUsd"] for p in r["priceComponents"]), r["hourlyUsd"])
                for p in r["priceComponents"]:
                    if "unitHourlyUsd" in p:
                        self.close(p["unitHourlyUsd"] * p["quantity"], p["hourlyUsd"])

    def test_inspector_evidence(self):
        data = load("sparecores-benchmarks")
        commit = data["attribution"]["sourceCommit"]
        self.assertRegex(commit, r"^[0-9a-f]{40}$")
        summary = data["importSummary"]
        self.assertFalse(summary["limitedImport"])
        self.assertFalse(summary["errors"])
        self.assertEqual(summary["accepted"], len(data["records"]))
        self.assertEqual(summary["accepted"] + sum(summary["exclusions"].values()), summary["attemptedConfigurations"])
        self.assertEqual(Counter(row["provider"] for row in data["records"]), summary["acceptedByProvider"])
        task = data["methodology"].get("taskPath", "geekbench/")
        self.assertIn(task, ("0/geekbench/", "geekbench/"))
        seen = set()
        for record in data["records"]:
            key = record["provider"], record["name"]
            self.assertNotIn(key, seen)
            seen.add(key)
            vendor = "alicloud" if key[0] == "alibaba" else key[0]
            run = record["geekbench6Multi"]
            path = f"https://raw.githubusercontent.com/SpareCores/sc-inspector-data/{commit}/data/{vendor}/{key[1]}/{task}"
            for field, filename in [("url", "stdout"), ("metadataUrl", "meta.json"), ("resultUrl", "results.json")]:
                self.assertEqual(run[field], path + filename)
            self.assertTrue(run["kernel"].startswith("Linux "))
            self.assertGreater(run["score"], 0)
            if run["nominalSpecsVerified"]:
                self.assertGreaterEqual(run["reportedMemoryGB"], run["ramGiB"] * .85 - .35)
                self.assertLessEqual(run["reportedMemoryGB"], run["ramGiB"] * 1.05)

    def test_machine_matches(self):
        catalog = {(row["provider"], row["name"]): row for row in self.catalog["instances"]}
        runs = defaultdict(dict)
        for name in ("benchmarks", "cpu-benchmarks-expanded", "gpu-cpu-benchmarks", "sparecores-benchmarks"):
            for row in load(name)["records"]:
                run = row["geekbench6Multi"]
                if not re.fullmatch(r"6\.[1-7]\.\d+", run["version"]):
                    continue
                if "Linux" not in (run.get("kernel") or run.get("edition") or ""):
                    continue
                if "SME" in (run.get("instructionSets") or "") or run.get("nominalSpecsVerified") is False:
                    continue
                key = row["provider"], row["name"], run["ramGiB"], run["vcpus"]
                runs[key][run.get("browserUrl") or run["url"]] = run["score"]
        specs = {row["id"]: row for row in load("gpu-bandwidth")["records"]}
        peaks = {row["id"]: row for row in load("gpu-fp32")["records"]}
        for row in self.hosts + self.machines:
            source = catalog[row["provider"], row["name"]]
            self.assertEqual(row["hourlyUsd"], source["hourlyUsd"])
            self.assertEqual(row["ramGiB"], source["ramGiB"])
            host = source.get("cpuBenchmarkName", row["name"])
            key = row["provider"], host, row["ramGiB"], source["vcpus"]
            self.assertEqual(row["cpuScore"], median(runs[key].values()), row["id"])
            if "bandwidthPerGpuGBps" in row:
                self.assertEqual(row["gpuCount"], source["gpuCount"])
                self.close(row["vramPerGpuGiB"] * row["gpuCount"], source["vramGiB"])
                spec = specs[row["bandwidthProvenance"]["bandwidthProvenance"]["recordId"]]
                peak = peaks[row["fp32Provenance"]["fp32Provenance"]["recordId"]]
                self.assertEqual(row["bandwidthPerGpuGBps"], spec["perGpuGBps"])
                self.assertEqual(row["fp32PerGpuTflops"], peak["perGpuTflops"])

    def test_cpu_and_matched_capacity_folds(self):
        predicted = {r["id"]: r["predicted"] for r in self.cpu["validation"]["predictions"]}
        families = sorted({r["modelFamily"] for r in self.hosts}, key=fold_key)
        errors, capacity_errors = [], []
        for fold in range(min(5, len(families))):
            held = set(families[fold::5])
            training = [r for r in self.hosts if r["modelFamily"] not in held]
            host, capacity = fit_cpu(training), fit_cpu(training, "vcpus")
            for r in self.hosts:
                if r["modelFamily"] in held:
                    self.close(host(r), predicted[r["id"]])
                    errors.append(abs(host(r) / r["hourlyUsd"] - 1))
                    capacity_errors.append(abs(capacity(r) / r["hourlyUsd"] - 1))
        self.close(fmean(errors), self.cpu["validation"]["mape"])
        comparison = self.experiments["cpu"]["comparisons"][0]
        alternative = next(v for v in comparison["variants"] if v["id"] == "cpu-capacity")
        self.close(fmean(capacity_errors), alternative["commonValidation"]["mape"])

    def test_gpu_and_reference_fits(self):
        host = fit_cpu(self.hosts)
        for r in self.hosts:
            self.close(host(r), r["fittedPrice"])
        k = fit_gpu(host, self.machines)
        self.close(k, self.gpu["fit"]["rawCoefficients"][0], 1e-6)
        print(f"Reference USD/hour, CPU {host(self.ref):.6f}, GPU total {host(self.ref) + k * bandwidth(self.ref):.6f}")
        for key, check in [("modelFamily", "validation"), ("gpuModelGroup", "gpuModelValidation")]:
            validation = self.gpu[check]
            predicted = {r["id"]: r["predicted"] for r in validation["predictions"]}
            errors = []
            for group in {r[key] for r in self.machines}:
                test = [r for r in self.machines if r[key] == group]
                excluded = {r["modelFamily"] for r in test}
                host = fit_cpu([r for r in self.hosts if r["modelFamily"] not in excluded])
                k = fit_gpu(host, [r for r in self.machines if r[key] != group])
                for r in test:
                    price = host(r) + k * bandwidth(r)
                    self.close(price, predicted[r["id"]], 1e-6)
                    errors.append(abs(price / r["hourlyUsd"] - 1))
            self.close(fmean(errors), validation["mape"], 1e-6)

    def test_history(self):
        archives = {s["publicationDate"]: s for s in load("historical-aws-prices")["snapshots"]}
        mapping = {r["id"]: r for r in load("historical-benchmark-mapping")["records"]}
        points = load("reference-history")["points"]
        self.assertEqual(set(archives), {p["publicationDate"] for p in points if p["kind"] == "archived-catalog"})
        for point in points:
            rows, counts = point["rows"], point["coverage"]
            self.assertEqual(counts["sourceRecordCount"], len(rows) + counts["rejectedCount"])
            if point["kind"] == "archived-catalog":
                archive = archives[point["publicationDate"]]
                self.assertEqual(archive["sha256"], point["sourceSha256"])
                self.assertEqual({r["id"]: r["hourlyUsd"] for r in archive["records"]},
                                 {r["id"]: r["hourlyUsd"] for r in rows})
            for r in rows:
                for key in ("name", "cpuScore", "vcpus", "ramGiB"):
                    self.assertEqual(mapping[r["id"]][key], r[key])
            host = fit_cpu([r for r in rows if r["kind"] == "cpu"])
            k = fit_gpu(host, [r for r in rows if r["kind"] == "gpu"])
            self.close(host(self.ref), point["cpu"]["hourlyUsd"])
            self.close(host(self.ref) + k * bandwidth(self.ref), point["gpu"]["hourlyUsd"], 1e-6)


if __name__ == "__main__":
    unittest.main(verbosity=2)
