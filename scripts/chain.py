"""Read SN34 chain facts (price, pool, emission per seat, UIDs) into raw/chain.json.
Needs the bittensor SDK (tested with 10.5): python -I scripts/chain.py raw/chain.json"""
import json, sys, time
import bittensor as bt

out = sys.argv[1]
s = bt.Subtensor("finney")
d = s.subnet(34)
mg = s.metagraph(34)
hk = list(mg.hotkeys)
inc = [float(x) for x in mg.incentive]
em = [float(x) for x in mg.emission]
reg = [int(x) for x in mg.block_at_registration] if hasattr(mg, "block_at_registration") else None
tempo = s.tempo(34) or 360
# miner pool per tempo = emission of the top-incentive uid / its incentive share
miner_pool = sum(em[i] for i in range(len(hk)) if inc[i] > 0)
blocks_per_day = 7200
tempos_per_day = blocks_per_day / (tempo + 1)
json.dump({
    "fetchedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    "block": int(s.block),
    "priceTaoPerAlpha": float(d.price.tao),
    "taoIn": float(d.tao_in.tao),
    "alphaIn": float(d.alpha_in.tao),
    "burnTao": float(s.recycle(34).tao),
    "tempo": int(tempo),
    "temposPerDay": tempos_per_day,
    "minerPoolAlphaPerTempo": miner_pool,
    "nUids": len(hk),
    "uids": {h: {"uid": i, "incentive": inc[i], "emissionAlphaPerTempo": em[i],
                 "registeredAtBlock": (reg[i] if reg else None)} for i, h in enumerate(hk)},
}, open(out, "w"))
print("ok", len(hk), "uids; miner pool", round(miner_pool, 2), "alpha/tempo")
