"""Fetch the public SN34 competition API and write the dashboard's data files.

Usage: python3 -I scripts/build_data.py            (fetch live, then build)
       python3 -I scripts/build_data.py --offline  (rebuild from raw/ only)
Writes app/public/data/{meta,runs,history,miners,chain,promotions}.json (or $SN34_DATA_OUT)
"""
import glob
import json
import os
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "raw")
OUT = os.environ.get("SN34_DATA_OUT") or os.path.join(ROOT, "app", "public", "data")
# optional, never committed: {"hotkeys": ["5F..."]} marks your own hotkeys with an "ours" tag
OURS = os.path.join(ROOT, "ours.json")
BASE = "https://competition.yugos.ai/api/competition"
CATS = ("chat_qa", "math_code", "agentic")


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "sn34-dashboard"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def fetch():
    cur = get(f"{BASE}?scope=current")
    hist = get(f"{BASE}?scope=history")
    done = [s for s in cur["submissions"] if s["status"] == "completed"]
    results = {}
    for i in range(0, len(done), 24):
        ids = ",".join(s["id"] for s in done[i:i + 24])
        for r in get(f"{BASE}/results?run_ids={ids}&scope=current")["runs"]:
            results[r["run_id"]] = r
    for name, obj in (("cur", cur), ("hist", hist), ("results", results)):
        json.dump(obj, open(os.path.join(RAW, f"{name}.json"), "w"))


def cats(s):
    return {c["category"]: {"q": c.get("quality"), "cost": c.get("costUsd"), "time": c.get("timeSeconds")}
            for c in (s.get("categories") or [])}


def promotions():
    """Every promoted run seen in any saved snapshot (the API's history scope has no decisions)."""
    seen = {}
    files = glob.glob("/root/yugos-sn34/live/*.json") + glob.glob("/root/yugos-sn34/live/*/comp-*.json") \
        + [os.path.join(RAW, "cur.json")]
    for f in files:
        try:
            c = json.load(open(f))
        except Exception:
            continue
        if not isinstance(c, dict):
            continue
        for s in c.get("submissions", []) or []:
            d = s.get("decision") or {}
            if d.get("promoted") and s.get("finishedAt"):
                seen[s["id"]] = {"id": s["id"], "hotkey": s["hotkey"], "pack": (s.get("pack") or {}).get("id"),
                                 "createdAt": s["createdAt"], "promotedAt": s["finishedAt"],
                                 "nv": d.get("netValue"), "lb": d.get("lowerBound"),
                                 "cost": (s.get("observations") or {}).get("minerCostUsd"),
                                 "cats": cats(s)}
    return sorted(seen.values(), key=lambda p: p["promotedAt"])


def main():
    if "--offline" not in sys.argv:
        fetch()
    os.makedirs(OUT, exist_ok=True)
    cur = json.load(open(os.path.join(RAW, "cur.json")))
    hist = json.load(open(os.path.join(RAW, "hist.json")))
    results = json.load(open(os.path.join(RAW, "results.json")))
    chain = json.load(open(os.path.join(RAW, "chain.json")))
    pol = cur["policy"]

    # ---- meta: pack, policy and the value of a dollar / an answer
    weights = cur["weights"]
    catpol = {}
    for c in CATS:
        p = pol["categories"][c]
        per_answer = 100 / p["questions"] * weights[c]
        catpol[c] = {**{k: p[k] for k in p if k != "tau"}, "tau": p.get("tau"), "weight": weights[c],
                     "nvPerAnswer": per_answer, "nvPerHardAnswer": per_answer * p["hardMultiplier"],
                     "nvPerDollar": per_answer / p["valueRegularUsd"]}
    meta = {"fetchedAt": cur["fetchedAt"], "confirmedAt": cur["confirmedAt"], "pack": cur["activePackId"],
            "phase": pol["phase"], "confidence": pol["confidence"], "bootstrapSamples": pol["bootstrapSamples"],
            "floorBasis": pol["floorBasis"], "minNetValue": cur["minNetValue"], "weights": weights,
            "categories": catpol, "stateCounts": cur["stateCounts"], "leaders": cur["leaders"],
            "unknownUnfinished": cur.get("unknownUnfinished"), "total": cur["total"],
            "packSize": next((s["pack"]["size"] for s in cur["submissions"] if s.get("pack")), None)}

    # ---- runs in the current pack, with per-dataset scores
    runs = []
    for s in cur["submissions"]:
        d = s.get("decision") or {}
        o = s.get("observations") or {}
        r = results.get(s["id"])
        ds = [{"cat": x["category"], "ds": x["dataset"], "n": x["assigned"], "score": x["mean_score"],
               "correct": x["correct"], "fractional": x["fractional"], "incorrect": x["incorrect"]}
              for x in (r["summary"]["datasets"] if r else [])]
        dcat = {k: {"nv": v.get("netValue"), "q": v.get("quality"), "floor": v.get("qualityFloor"),
                    "failures": v.get("failures") or []} for k, v in (d.get("categories") or {}).items()}
        seat = next((l["weight"] for l in cur["leaders"] if s["id"] in l["submissionIds"]), None)
        runs.append({"id": s["id"], "short": s["id"].replace("billing-", "")[:8], "hotkey": s["hotkey"],
                     "status": s["status"], "reason": s.get("reason"), "createdAt": s["createdAt"],
                     "finishedAt": s.get("finishedAt"), "order": s.get("finalizationOrder"),
                     "wall": o.get("wallTimeSeconds"), "cost": o.get("minerCostUsd"),
                     "serviceCost": o.get("serviceCostUsd"), "cats": cats(s),
                     "promoted": bool(d.get("promoted")), "eligible": d.get("eligible"),
                     "nv": d.get("netValue"), "lb": d.get("lowerBound"), "reasons": d.get("reasons") or [],
                     "dcats": dcat, "datasets": ds,
                     "mean": (r or {}).get("summary", {}).get("mean_score"), "seat": seat})
    # the current scope leaves out runs still in progress; the history scope lists them
    listed = {r["id"] for r in runs}
    for s in hist["submissions"]:
        if (s.get("pack") or {}).get("id") != cur["activePackId"] or s["id"] in listed:
            continue
        o = s.get("observations") or {}
        runs.append({"id": s["id"], "short": s["id"].replace("billing-", "")[:8], "hotkey": s["hotkey"],
                     "status": s["status"], "reason": s.get("reason"), "createdAt": s["createdAt"],
                     "finishedAt": s.get("finishedAt"), "order": None, "wall": o.get("wallTimeSeconds"),
                     "cost": o.get("minerCostUsd"), "serviceCost": o.get("serviceCostUsd"), "cats": cats(s),
                     "promoted": False, "eligible": None, "nv": None, "lb": None, "reasons": [], "dcats": {},
                     "datasets": [], "mean": None, "seat": None, "fromHistory": True})
    ours = set(json.load(open(OURS)).get("hotkeys") or []) if os.path.exists(OURS) else set()
    for r in runs:
        r["ours"] = r["hotkey"] in ours
    runs.sort(key=lambda r: r["createdAt"])

    # ---- history: every run the API still lists (500 newest)
    history = []
    for s in hist["submissions"]:
        o = s.get("observations") or {}
        hn = s.get("historicalNetValue") or {}
        history.append({"id": s["id"], "hotkey": s["hotkey"], "pack": (s.get("pack") or {}).get("id"),
                        "status": s["status"], "createdAt": s["createdAt"], "finishedAt": s.get("finishedAt"),
                        "cost": o.get("minerCostUsd"), "wall": o.get("wallTimeSeconds"), "cats": cats(s),
                        "nv": hn.get("netValue"), "reason": s.get("reason")})
    history.sort(key=lambda r: r["createdAt"])

    # ---- miners: one row per hotkey over the whole history
    proms = promotions()
    miners = {}
    for h in history:
        m = miners.setdefault(h["hotkey"], {"hotkey": h["hotkey"], "runs": 0, "completed": 0, "rejected": 0,
                                            "spend": 0.0, "packs": set(), "first": h["createdAt"],
                                            "last": h["createdAt"], "bestNv": None, "curRuns": 0})
        m["runs"] += 1
        m["completed"] += h["status"] == "completed"
        m["rejected"] += h["status"] == "rejected"
        m["spend"] += h["cost"] or 0
        m["packs"].add(h["pack"])
        m["last"] = max(m["last"], h["createdAt"])
        m["curRuns"] += h["pack"] == cur["activePackId"]
        if h["nv"] is not None and h["pack"] == cur["activePackId"]:
            m["bestNv"] = h["nv"] if m["bestNv"] is None else max(m["bestNv"], h["nv"])
    for m in miners.values():
        m["packs"] = sorted(p for p in m["packs"] if p)
        m["wins"] = sum(1 for p in proms if p["hotkey"] == m["hotkey"])
        u = chain["uids"].get(m["hotkey"])
        m["uid"] = u["uid"] if u else None
        m["incentive"] = u["incentive"] if u else None
        seat = next((l["weight"] for l in cur["leaders"] if l["hotkey"] == m["hotkey"]), None)
        m["seat"] = seat
        m["ours"] = m["hotkey"] in ours
    miners = sorted(miners.values(), key=lambda m: -m["spend"])

    # ---- chain + seat income
    pool_day = chain["minerPoolAlphaPerTempo"] * chain["temposPerDay"]
    chain_out = {k: chain[k] for k in chain if k != "uids"}
    chain_out["minerPoolAlphaPerDay"] = pool_day
    chain_out["seats"] = [{"weight": l["weight"], "hotkey": l["hotkey"],
                           "uid": (chain["uids"].get(l["hotkey"]) or {}).get("uid"),
                           "incentiveOnChain": (chain["uids"].get(l["hotkey"]) or {}).get("incentive"),
                           "alphaPerDay": pool_day * l["weight"],
                           "taoPerDay": pool_day * l["weight"] * chain["priceTaoPerAlpha"]}
                          for l in cur["leaders"]]

    files = {"meta": meta, "runs": runs, "history": history, "miners": miners, "chain": chain_out,
             "promotions": proms}
    for name, obj in files.items():  # write to a temp file, then swap, so readers never see half a file
        tmp = os.path.join(OUT, f".{name}.json.tmp")
        with open(tmp, "w") as f:
            json.dump(obj, f, separators=(",", ":"))
        os.chmod(tmp, 0o644)
        os.replace(tmp, os.path.join(OUT, f"{name}.json"))
    print("wrote", {k: (len(v) if isinstance(v, list) else "obj") for k, v in files.items()})


main()
