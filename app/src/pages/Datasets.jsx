import React, { useState } from "react";
import { CATS, CAT_LABEL, CAT_COLOR, num, signed, short, dsName, median, max, min } from "../lib.js";

function Strip({ values, champ, floor, lo, hi, cat }) {
  const P = (v) => `${(100 * (v - lo)) / (hi - lo || 1)}%`;
  return (
    <div style={{ position: "relative", height: 34 }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 16, height: 1, background: "var(--axis)" }} />
      {floor != null && floor >= lo && <div title={`Floor ${num(floor, 3)}`} style={{ position: "absolute", left: P(floor), top: 2, bottom: 2, width: 2, background: "var(--ink)" }} />}
      {values.map((v, i) => (
        <span key={i} title={`${short(v.hk)} ${num(v.s, 3)}`} style={{ position: "absolute", left: P(v.s), top: 11, width: 10, height: 10, marginLeft: -5, borderRadius: "50%", background: CAT_COLOR[cat], opacity: 0.55, border: "1px solid var(--bg)" }} />
      ))}
      {champ != null && <span title={`Champion ${num(champ, 3)}`} style={{ position: "absolute", left: P(champ), top: 9, width: 13, height: 13, marginLeft: -6.5, background: "var(--claret)", transform: "rotate(45deg)", border: "2px solid var(--bg)" }} />}
    </div>
  );
}

export default function Datasets({ d }) {
  const { completed, champRun, meta } = d;
  const [sortBy, setSortBy] = useState("gap");
  const keys = [];
  for (const r of completed) for (const x of r.datasets) if (!keys.find((k) => k.cat === x.cat && k.ds === x.ds)) keys.push({ cat: x.cat, ds: x.ds, n: x.n });
  const rows = keys.map((k) => {
    const vals = completed.map((r) => ({ hk: r.hotkey, s: r.datasets.find((y) => y.cat === k.cat && y.ds === k.ds)?.score })).filter((v) => v.s != null);
    const ch = champRun?.datasets.find((y) => y.cat === k.cat && y.ds === k.ds)?.score;
    const best = vals.reduce((a, b) => (a == null || b.s > a.s ? b : a), null);
    const gapAns = best && ch != null ? Math.max(0, best.s - ch) * k.n : 0;
    return { ...k, vals, ch, best, med: median(vals.map((v) => v.s)), lo: min(vals.map((v) => v.s)), gapAns, gapNv: gapAns * meta.categories[k.cat].nvPerAnswer };
  });
  const sorted = [...rows].sort((a, b) => (sortBy === "gap" ? b.gapNv - a.gapNv : CATS.indexOf(a.cat) - CATS.indexOf(b.cat) || b.n - a.n));
  const top = sorted[0];

  return (
    <>
      <h2 className="find">{top && top.gapNv > 0 ? `${dsName(top.ds)}${top.ds === "private" ? ` (${CAT_LABEL[top.cat]})` : ""} is where the champion leaves the most on the table` : "Datasets of the current pack"}</h2>
      <p className="lede">For each dataset: every completed run's score, the champion's, and how many answers the best run got that the champion missed. One extra answer is worth {num(meta.categories.chat_qa.nvPerAnswer, 3)} net value in chat, {num(meta.categories.math_code.nvPerAnswer, 3)} in math and {num(meta.categories.agentic.nvPerAnswer, 3)} in agentic (double on hard questions).</p>

      <section id="cats">
        <h3>Category quality against the floors</h3>
        <p className="sub">Dots are runs; the black bar is the floor every run must clear; the diamond is the champion.</p>
        <div className="rows" style={{ gap: 14 }}>
          {CATS.map((c) => {
            const vals = completed.map((r) => ({ hk: r.hotkey, s: r.cats[c]?.q })).filter((v) => v.s != null);
            const p = meta.categories[c];
            const lo = Math.floor((Math.min(...vals.map((v) => v.s), p.qualityFloor) - 0.01) * 50) / 50;
            return (
              <div key={c} className="row" style={{ gridTemplateColumns: "8em minmax(0,1fr) 11em" }}>
                <span><span className="sw sq" style={{ background: CAT_COLOR[c], marginRight: 6 }} />{CAT_LABEL[c]}</span>
                <div><Strip values={vals} champ={champRun?.cats[c]?.q} floor={p.qualityFloor} lo={lo} hi={1} cat={c} /><div className="why" style={{ display: "flex", justifyContent: "space-between" }}><span>{num(lo, 2)}</span><span>1.00</span></div></div>
                <span className="why" style={{ margin: 0 }}>floor {num(p.qualityFloor, 3)}<br />private {num(p.privateQualityFloor, 3)}{p.hardQualityFloor != null ? <><br />hard {num(p.hardQualityFloor, 3)}</> : null}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="sec" id="sets">
        <h3>Datasets</h3>
        <div className="ctrl" role="group" aria-label="Sort datasets">
          <button className="chip" aria-pressed={sortBy === "gap"} onClick={() => setSortBy("gap")}>Biggest gap first</button>
          <button className="chip" aria-pressed={sortBy === "cat"} onClick={() => setSortBy("cat")}>By category</button>
        </div>
        <div className="scroll">
          <table>
            <thead><tr><th>Dataset</th><th className="n">Qs</th><th className="n">Champion</th><th className="n">Median</th><th className="n">Best</th><th className="n">Answers missed</th><th className="n">Worth (NV)</th><th style={{ width: "34%" }}>All runs</th></tr></thead>
            <tbody>
              {sorted.map((x) => (
                <tr key={x.cat + x.ds}>
                  <td><span className="sw sq" style={{ background: CAT_COLOR[x.cat], marginRight: 6 }} />{dsName(x.ds)}{x.ds === "private" ? ` (${CAT_LABEL[x.cat]})` : ""}</td>
                  <td className="n">{x.n}</td>
                  <td className="n">{num(x.ch, 3)}</td>
                  <td className="n">{num(x.med, 3)}</td>
                  <td className="n" title={x.best ? `by ${short(x.best.hk)}` : ""}>{num(x.best?.s, 3)}</td>
                  <td className="n">{num(x.gapAns, 1)}</td>
                  <td className="n">{signed(x.gapNv, 2)}</td>
                  <td><Strip values={x.vals} champ={x.ch} lo={Math.max(0, Math.floor((x.lo - 0.02) * 20) / 20)} hi={1} cat={x.cat} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">"Answers missed" = (best run's score − champion's score) × questions; the worth counts them as regular, not hard, answers and ignores cost. The best score on each dataset comes from different runs, so the sum is an upper bound no single run reached.</p>
      </section>
    </>
  );
}
