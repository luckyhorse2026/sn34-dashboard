# SN34 miner dashboard

A static dashboard for the Bittensor SN34 (Yugos) LLM-router competition. It rebuilds its data from the
public competition API and the Bittensor chain. It has no backend: a small Python script writes JSON files,
and a React page reads them.

## Pages

| Page | What it shows |
|---|---|
| Overview | The current champion, how long it has held the seat, and the pack's state at a glance |
| Runs | Every submission in the current pack, including runs in progress, with category scores against the quality floors; select a row for per-dataset scores |
| Datasets | Per dataset: every completed run's score, the champion's, and how many answers the best run got that the champion missed |
| Economics | How net value trades answers against dollars, what promotion needs (70% lower bound over the incumbent), and what a seat pays |
| Miners | Spend and results per hotkey over the newest 500 runs |
| History | Every champion on record, how long each reign lasted and what the run cost |
| Rules | The live policy of the active pack: per-answer values, floors and weights |

## Run it

```bash
# 1. chain facts (price, pool, emission per seat); needs the bittensor SDK
python -I scripts/chain.py raw/chain.json
# 2. competition API snapshot -> app/public/data/*.json  (--offline rebuilds from raw/ only)
python3 -I scripts/build_data.py
# 3. build the page
cd app && npm ci && npx vite build      # static site in app/dist
```

To serve it from a web server, set `SN34_DATA_OUT=/var/www/sn34/data` for step 2, copy `app/dist/` next to it,
and run steps 1 and 2 on a timer. The open page checks for a new snapshot every two minutes.

To tag your own hotkeys with "ours", put `{"hotkeys": ["5F..."]}` in `ours.json` at the repository root. That
file is listed in `.gitignore`.

## Notes

- The data comes from `https://competition.yugos.ai/api/competition` (the current pack and the 500 newest
  runs) and the finney chain (netuid 34). Nothing is scraped from behind a login.
- Net value bounds and the economics page use the competition's published policy for the active pack.
