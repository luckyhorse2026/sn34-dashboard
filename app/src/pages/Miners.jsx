import React, { useMemo, useState } from "react";
import { BarRows } from "../charts.jsx";
import { usd, num, signed, short, day, sum } from "../lib.js";

const COLS = [["hotkey", "Hotkey", false], ["uid", "UID", true], ["seat", "Seat", true], ["runs", "Runs", true], ["curRuns", "This pack", true], ["rejected", "Rejected", true], ["spend", "Spend", true], ["wins", "Wins", true], ["bestNv", "Best NV this pack", true], ["first", "First run", false], ["last", "Last run", false]];

export default function Miners({ d }) {
  const { miners, meta } = d;
  const [sort, setSort] = useState(["spend", -1]);
  const [q, setQ] = useState("");
  const [onlyCur, setOnlyCur] = useState(false);
  const rows = useMemo(() => {
    let r = miners.filter((m) => (!onlyCur || m.curRuns > 0) && (!q || m.hotkey.toLowerCase().includes(q.toLowerCase())));
    const [k, dir] = sort;
    return [...r].sort((a, b) => {
      const va = a[k], vb = b[k];
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      return (va < vb ? -1 : va > vb ? 1 : 0) * dir;
    });
  }, [miners, sort, q, onlyCur]);
  const active = miners.filter((m) => m.curRuns > 0);
  const top = [...miners].sort((a, b) => b.spend - a.spend).slice(0, 12);
  const total = sum(miners.map((m) => m.spend));

  return (
    <>
      <h2 className="find">{active.length} hotkeys are racing this pack; {miners.length} have run since {day(miners.reduce((a, m) => (m.first < a ? m.first : a), miners[0].first))}</h2>
      <p className="lede">Spend and results per hotkey over the 500 newest runs the API lists ({usd(total, 0)} of model spend). Wins count promotions we have on record (packs v0.4 and v0.5).</p>
      <div className="grid2">
        <section>
          <div className="ctrl">
            <button className="chip" aria-pressed={onlyCur} onClick={() => setOnlyCur(!onlyCur)}>Only this pack ({meta.pack})</button>
            <input id="miner-search" type="search" placeholder="Hotkey" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search hotkey" />
          </div>
          <div className="scroll">
            <table>
              <thead><tr>{COLS.map(([k, l, n]) => (
                <th key={k} className={n ? "n" : ""} aria-sort={sort[0] === k ? (sort[1] > 0 ? "ascending" : "descending") : "none"}>
                  <button onClick={() => setSort([k, sort[0] === k ? -sort[1] : n ? -1 : 1])}>{l}{sort[0] === k ? (sort[1] > 0 ? " ↑" : " ↓") : ""}</button>
                </th>))}</tr></thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.hotkey} className={m.seat ? "hl" : ""}>
                    <td className="hk" title={m.hotkey}>{short(m.hotkey)}{m.ours ? <span className="tag ours">ours</span> : null}</td>
                    <td className="n">{m.uid ?? "—"}</td>
                    <td className="n">{m.seat ? `${Math.round(m.seat * 100)}%` : ""}</td>
                    <td className="n">{m.runs}</td>
                    <td className="n">{m.curRuns || ""}</td>
                    <td className="n">{m.rejected || ""}</td>
                    <td className="n">{usd(m.spend, 0)}</td>
                    <td className="n">{m.wins || ""}</td>
                    <td className="n">{signed(m.bestNv)}</td>
                    <td className="mono" style={{ whiteSpace: "nowrap" }}>{day(m.first)}</td>
                    <td className="mono" style={{ whiteSpace: "nowrap" }}>{day(m.last)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">UID is blank where the hotkey is no longer registered on SN34. Best NV is against whichever champion held the seat at the time.</p>
        </section>
        <aside className="panel">
          <h3>Biggest spenders</h3>
          <p className="sub">Model spend over the listed runs, top 12.</p>
          <BarRows rows={top.map((m) => ({ key: m.hotkey, label: short(m.hotkey), value: m.spend, title: `${m.runs} runs, ${m.wins} wins`, color: m.seat ? "var(--claret)" : "var(--c1)" }))} fmt={(v) => usd(v, 0)} />
          <ul className="legend" style={{ marginTop: 10 }}>
            <li><span className="sw sq" style={{ background: "var(--claret)" }} />Holds a seat now</li>
            <li><span className="sw sq" style={{ background: "var(--c1)" }} />No seat</li>
          </ul>
        </aside>
      </div>
    </>
  );
}
