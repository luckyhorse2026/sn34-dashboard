import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { median, Z70, when } from "./lib.js";
import Overview from "./pages/Overview.jsx";
import Runs from "./pages/Runs.jsx";
import RunDetail from "./pages/RunDetail.jsx";
import Datasets from "./pages/Datasets.jsx";
import Economics from "./pages/Economics.jsx";
import Miners from "./pages/Miners.jsx";
import History from "./pages/History.jsx";
import Rules from "./pages/Rules.jsx";

const FILES = ["meta", "runs", "history", "miners", "chain", "promotions"];
const NAV = [
  ["overview", "Overview"], ["runs", "Runs"], ["datasets", "Datasets"], ["economics", "Economics"],
  ["miners", "Miners"], ["history", "History"], ["rules", "Rules"],
];

function useHash() {
  const read = () => (window.location.hash || "").replace(/^#/, "") || "overview";
  const [h, setH] = useState(read);
  useEffect(() => {
    const on = () => { setH(read()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return h;
}

function derive(raw) {
  const { meta, runs, promotions, chain } = raw;
  const seat = meta.leaders.find((l) => l.current) || meta.leaders[0];
  const champRun = runs.find((r) => seat && seat.submissionIds.includes(r.id)) || null;
  const champProm = [...promotions].reverse().find((p) => seat && p.hotkey === seat.hotkey) || null;
  const completed = runs.filter((r) => r.status === "completed");
  const seVals = completed.filter((r) => r.nv != null && r.lb != null).map((r) => (r.nv - r.lb) / Z70);
  const se = median(seVals) || 0.9;
  const fetched = meta.fetchedAt;
  return { ...raw, seat, champRun, champProm, completed, se, seN: seVals.length, fetched, chainInfo: chain };
}

function App() {
  const [raw, setRaw] = useState(null);
  const [err, setErr] = useState(null);
  const [got, setGot] = useState(0);
  const hash = useHash();
  useEffect(() => {
    let n = 0;
    let last = null;
    let stop = false;
    const load = (first) => Promise.all(FILES.map((f) => fetch(`./data/${f}.json`, { cache: "no-store" }).then((r) => {
      if (!r.ok) throw new Error(`${f}.json: HTTP ${r.status}`);
      return r.json();
    }).then((j) => { if (first) { n += 1; setGot(n); } return [f, j]; })))
      .then((pairs) => { if (stop) return; const o = Object.fromEntries(pairs); last = o.meta.fetchedAt; setRaw(o); setErr(null); })
      .catch((e) => { if (first) setErr(String(e.message || e)); });
    load(true);
    // the server rebuilds the data every 10 minutes; look for a new snapshot every 2
    const timer = setInterval(() => {
      fetch("./data/meta.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null))
        .then((m) => { if (m && last && m.fetchedAt !== last) load(false); }).catch(() => {});
    }, 120000);
    return () => { stop = true; clearInterval(timer); };
  }, []);
  const data = useMemo(() => (raw ? derive(raw) : null), [raw]);
  const page = hash.startsWith("run-") ? "runs" : hash;

  let body;
  if (err) body = <p className="lede">The data files did not load ({err}).</p>;
  else if (!data) body = <p className="lede">Loading the competition snapshot… {got} of {FILES.length} files.</p>;
  else if (hash.startsWith("run-")) body = <RunDetail d={data} short={hash.slice(4)} />;
  else {
    const P = { overview: Overview, runs: Runs, datasets: Datasets, economics: Economics, miners: Miners, history: History, rules: Rules }[page] || Overview;
    body = <P d={data} />;
  }
  return (
    <>
      <header className="top">
        <div className="wrap">
          <div className="mast">
            <h1>SN34 miner dashboard</h1>
            <p>{data ? <>Pack <b>{data.meta.pack}</b> · API snapshot {when(data.meta.fetchedAt)} UTC · chain block {data.chain.block.toLocaleString("en-US")}</> : "Public competition API and chain snapshot"}</p>
          </div>
          <nav className="nav" aria-label="Sections">
            {NAV.map(([k, label]) => <a key={k} href={`#${k}`} aria-current={page === k ? "page" : undefined}>{label}</a>)}
          </nav>
        </div>
      </header>
      <main className="wrap">{body}</main>
      <footer className="wrap foot">
        Figures come from the public competition API (current pack and the 500 newest runs) and the Bittensor chain.
        The server rebuilds them on a timer and the open page picks up each new snapshot on its own; the time in the header is the latest one.
      </footer>
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);
