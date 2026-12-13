#!/usr/bin/env python3
"""Render the saved CPU and GPU estimates as one A4 methodology sheet."""

import json
from datetime import datetime
from zoneinfo import ZoneInfo
from math import exp, log
from pathlib import Path
from xml.sax.saxutils import quoteattr

from reportlab import rl_config
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output/pdf/compute-price-methodology.pdf"
PROVIDER_SOURCES = {
    "aws": ("AWS", "https://aws.amazon.com/ec2/pricing/on-demand/"),
    "azure": ("Microsoft Azure", "https://learn.microsoft.com/en-us/rest/api/cost-management/retail-prices/azure-retail-prices"),
    "gcp": ("Google Cloud", "https://cloud.google.com/products/compute/pricing"),
    "alibaba": ("Alibaba Cloud", "https://www.alibabacloud.com/en/product/ecs/pricing"),
    "oracle": ("Oracle Cloud", "https://www.oracle.com/cloud/compute/pricing/"),
    "ibm": ("IBM Cloud", "https://cloud.ibm.com/docs/account?topic=account-getting-pricing-api"),
}

PAGE_W, PAGE_H = A4
MARGIN = 38
RIGHT = PAGE_W - MARGIN
WIDTH = RIGHT - MARGIN
NAVY = HexColor("#152E46")
INK = HexColor("#24374A")
MUTED = HexColor("#4D6273")
RED = HexColor("#982A3B")
LINE = HexColor("#C7D2DA")
TINT = HexColor("#EFF4F7")
WHITE = HexColor("#FFFFFF")
SANS, BOLD = "Helvetica", "Helvetica-Bold"
SERIF = "Times-Bold"


def load(name):
    return json.loads((ROOT / f"data/{name}.json").read_text(encoding="utf-8"))


def text(c, x, top, value, size=10, font=SANS, color=INK, right=False):
    c.setFillColor(color)
    c.setFont(font, size)
    draw = c.drawRightString if right else c.drawString
    draw(x, PAGE_H - top - size * 0.8, value)


def rule(c, top, color=LINE, weight=0.6):
    c.setStrokeColor(color)
    c.setLineWidth(weight)
    c.line(MARGIN, PAGE_H - top, RIGHT, PAGE_H - top)


def paragraph(c, top, value, size=10.5, leading=14.0, color=INK, font=SANS,
              x=MARGIN, width=WIDTH):
    style = ParagraphStyle("copy", fontName=font, fontSize=size, leading=leading, textColor=color)
    block = Paragraph(value, style)
    _, height = block.wrap(width, PAGE_H)
    block.drawOn(c, x, PAGE_H - top - height)
    return top + height


def heading(c, top, title):
    text(c, MARGIN, top, title, 16, SERIF, NAVY)
    return top + 22


def estimates(c, top, cpu, gpu, ref):
    fit = cpu["fit"]
    host = exp(fit["logA"] + sum(
        slope * log(ref[key] / fit["reference"][key])
        for key, slope in zip(fit["keys"], fit["slopes"], strict=True)
    ))
    total = host + gpu["fit"]["rawCoefficients"][0] * ref["gpuCount"] * ref["bandwidthPerGpuGBps"]
    columns = [MARGIN + 12, MARGIN + 245, MARGIN + 320, MARGIN + 407, RIGHT - 12]
    c.setFillColor(NAVY)
    c.rect(MARGIN, PAGE_H - top - 22, WIDTH, 22, fill=1, stroke=0)
    for i, label in enumerate(["Reference", "Machines", "Families", "Mean error", "USD / hour"]):
        text(c, columns[i], top + 6.5, label, 9.5, BOLD, WHITE, right=i > 0)
    top += 22
    c.setFillColor(TINT)
    c.rect(MARGIN, PAGE_H - top - 58, WIDTH, 58, fill=1, stroke=0)
    for label, model, amount in [
        (f'{ref["name"]} CPU and RAM', cpu, host),
        ("Same host + one H100 SXM", gpu, total),
    ]:
        text(c, columns[0], top + 9, label, 10.5, BOLD, NAVY)
        for i, value in enumerate([f'{model["sampleCount"]:,}', f'{model["familyCount"]:,}',
                                   f'{model["validation"]["mape"]:.2%}'], start=1):
            text(c, columns[i], top + 9, value, 10.5, right=True)
        text(c, columns[-1], top + 7, f"${amount:,.3f}", 13.5, BOLD, NAVY, right=True)
        top += 29
        rule(c, top)
    return top


def equation(c, top, label, formula):
    text(c, MARGIN, top + 4, label, 9, BOLD, RED)
    return paragraph(c, top, formula, 15.2, 19, NAVY, "Times-Roman",
                     MARGIN + 76, WIDTH - 76)


def comparison(c, x, top, width, label, maximum, target, device):
    """Two bars share a zero origin within each panel. Never clip an in-range target."""
    text(c, x, top, label, 10.2, BOLD, NAVY)
    scale = (width - 107) / max(maximum or 0, target)
    for index, (name, value, color) in enumerate([
        ("Sample max", maximum, NAVY), (device, target, RED),
    ]):
        y = top + 19 + 15 * index
        text(c, x, y, name, 9.4, SANS, color)
        if value:
            c.setFillColor(color)
            c.rect(x + 62, PAGE_H - y - 7.5, scale * value, 5.5, stroke=0, fill=1)
        number = f"{value:,.0f}" if value else "n/a"
        text(c, x + width, y, number, 9.7, BOLD, color, right=True)


def sources(c, top, ref, providers):
    def link(label, url):
        return f'<link href={quoteattr(url)} color="#982A3B">{label}</link>'

    links = [link(*PROVIDER_SOURCES[key]) for key in providers] + [
        link("GPU specs", "https://docs.cloud.google.com/compute/docs/gpus"),
        link("AWS archives", "https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/using-the-aws-price-list-bulk-api-fetching-price-list-files-manually.html"),
        link("Mac mini", ref["specificationSourceUrl"]),
        link("CPU score", ref["cpuBenchmark"]["sourceUrl"]),
        link("H100", ref["gpuSpecificationSourceUrl"]),
    ]
    rule(c, top)
    y = paragraph(c, top + 9, "<b>Sources</b> &nbsp; " + " · ".join(links), 9, 12, MUTED)
    credit = link("Spare Cores Inspector", "https://github.com/SpareCores/sc-inspector-data")
    license_link = link("CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/")
    return paragraph(c, y + 3, f"CPU measurements adapted from {credit} under {license_link}. "
                     "The Data tab links each machine to its sources.", 9, 12, MUTED)


def draw():
    experiments, resources = load("experiments"), load("gpu-resource-experiments")
    cpu = experiments["cpu"]["displayed"]
    gpu = next(model for model in resources["singleResourceComparison"]["variants"]
               if model["id"] == "gpu-bandwidth-linear")
    ref = load("reference-machine")
    if experiments["priceUpdatedAt"] != resources["priceUpdatedAt"]:
        raise ValueError("CPU and GPU price dates differ")
    for model, rows in [(cpu, cpu["rows"]), (gpu, resources["rows"])]:
        if not model["sampleCount"] == len(rows) == model["validation"]["testedCount"]:
            raise ValueError(f'Incomplete validation for {model["id"]}')
    fit = cpu["fit"]
    if any(fit[key] != gpu["fit"]["cpuFit"][key] for key in ("A", "logA", "keys", "reference", "slopes")):
        raise ValueError("GPU host estimate differs from CPU model")
    if fit["keys"] != ["ramGiB", "cpuScore"] or gpu["fit"]["resourceKeys"] != ["bandwidthPerGpuGBps"]:
        raise ValueError("Update the printed equations for the new model inputs")
    snapshot = datetime.fromisoformat(experiments["priceUpdatedAt"]).astimezone(ZoneInfo("America/Los_Angeles"))
    included = {row["provider"] for row in cpu["rows"] + resources["rows"]}
    providers = [key for key in PROVIDER_SOURCES if key in included]
    names = [PROVIDER_SOURCES[key][0] for key in providers]
    scope = ", ".join(names[:-1]) + " and " + names[-1] if len(names) > 1 else names[0]

    OUT.parent.mkdir(parents=True, exist_ok=True)
    rl_config.useA85 = False
    c = canvas.Canvas(str(OUT), pagesize=A4, pageCompression=1)
    c.setTitle("The price of compute | Methodology")
    c.setAuthor("The price of compute")
    c.setSubject(f"Cloud rental estimates and prediction errors for {snapshot.date()}")
    c.setCreator("The price of compute")
    text(c, MARGIN, 32, "THE PRICE OF COMPUTE     /     METHODOLOGY", 9, BOLD, RED)
    text(c, RIGHT, 32, snapshot.strftime("Prices as of %d %b %Y  ·  %H:%M %Z"), 9.3, SANS, MUTED, right=True)
    rule(c, 51, NAVY, 1)
    text(c, MARGIN - 1, 66, "How we estimate cloud prices", 29, SERIF, NAVY)
    y = paragraph(c, 104,
        f"We use public on-demand Linux rates in one US region each for {scope}. "
        "Rates exclude discounts, taxes and separate storage or traffic fees.")
    y = estimates(c, y + 14, cpu, gpu, ref)

    y = heading(c, y + 18, "The price of a whole machine")
    alpha, beta = fit["slopes"]
    ram, score = (fit["reference"][key] for key in fit["keys"])
    y = equation(c, y, "CPU HOST",
        f'<i>H</i> = {fit["A"]:.5f} × (<i>R</i> / {ram})<super>{alpha:.5f}</super>'
        f' × (<i>C</i> / {score:,})<super>{beta:.5f}</super>')
    y = paragraph(c, y + 4,
        "<b>R</b> is RAM in GiB. <b>C</b> is the median Geekbench 6 multi-core score for that Linux machine size. "
        "We fit the host price <b>H</b> by least squares on log prices and log inputs. Each machine has equal weight.")
    k = gpu["fit"]["rawCoefficients"][0]
    y = equation(c, y + 13, "GPU TOTAL", f"<i>P</i> = <i>H</i> + {k:.8f} × <i>n</i> × <i>B</i>")
    y = paragraph(c, y + 4,
        "<b>n</b> counts full GPUs. <b>B</b> is memory bandwidth per GPU in GB/s. We fit the total price <b>P</b> by minimizing "
        "squared log errors, giving each family equal weight. We require complete hardware data, including "
        "video memory and peak computing speed, so we can compare equations on the same machines.")
    y = heading(c, y + 17, "How we check predictions")
    y = paragraph(c, y,
        "A family groups related sizes from one provider. We split CPU families into five groups and predict "
        "each group using the other four. For GPUs, we refit both equations with one family left out at a time. "
        "<b>Mean error</b> is the average absolute difference as a percentage of each machine’s listed price.")
    paired = next(group for group in experiments["cpu"]["comparisons"]
                  if group["id"] == "cpu-benchmark-ablation")
    capacity = next(model for model in paired["variants"]
                    if model["id"] == "cpu-capacity")
    matched = capacity["commonValidation"]
    alternative = (f'RAM plus vCPU count gave {matched["mape"]:.2%} error on the same machines. '
                   if matched["testedCount"] == cpu["sampleCount"] else "")
    y = paragraph(c, y + 7, alternative +
        "Geekbench lets us compare performance. The GPU error may be optimistic because we chose bandwidth "
        "after comparing models.")

    y = heading(c, y + 17, "Limits of the reference prices")
    ram_limit = ref["ramGiB"]
    max_score = max((r["cpuScore"] for r in cpu["rows"] if r["ramGiB"] <= ram_limit), default=None)
    max_bandwidth = max(r["bandwidthPerGpuGBps"] for r in resources["rows"])
    half = (WIDTH - 30) / 2
    comparison(c, MARGIN, y + 2, half, f"CPU score at {ram_limit} GiB or less",
               max_score, ref["cpuScore"], ref["name"])
    comparison(c, RIGHT - half, y + 2, half, "Memory bandwidth per GPU (GB/s)",
               max_bandwidth, ref["bandwidthPerGpuGBps"], "H100 SXM")
    beyond_cpu = max_score is not None and ref["cpuScore"] > max_score
    beyond_gpu = ref["bandwidthPerGpuGBps"] > max_bandwidth
    note = ("Both estimates extend beyond the sample. " if beyond_cpu and beyond_gpu else
            "The CPU reference extends beyond the sample. " if beyond_cpu else
            "The GPU reference extends beyond the sample. " if beyond_gpu else "")
    at_target = sum(r["bandwidthPerGpuGBps"] >= ref["bandwidthPerGpuGBps"] for r in resources["rows"])
    support = (f'{at_target} of {len(resources["rows"])} GPU configurations match or exceed the reference bandwidth. '
               if at_target else "")
    y = paragraph(c, y + 57, note + support +
        f'The {ref["name"]} score comes from one macOS run. We model {ram_limit}&nbsp;GB as {ram_limit}&nbsp;GiB. '
        'The host with an H100 is hypothetical. Both prices are estimates.')
    y = heading(c, y + 16, "History and updates")
    y = paragraph(c, y,
        "The history chart tracks the same references in nominal dollars using AWS prices alone. We refit "
        "the equations for each date using scores for matching machines, often measured years later. "
        "The 2016 archive has only two matching GPU machines in one family.")
    y = paragraph(c, y + 6,
        "Daily updates keep benchmarks fixed. New fits exclude failed sources and rates over 36 hours old.")
    bottom = sources(c, max(y + 14, PAGE_H - 74), ref, providers)
    if bottom > PAGE_H - 25:
        raise RuntimeError(f"Methodology exceeds the bottom margin by {bottom - PAGE_H + 25:.1f} pt")
    c.showPage()
    c.save()
    print(f"Created {OUT} with {PAGE_H - bottom:.1f} pt bottom margin")


if __name__ == "__main__":
    draw()
