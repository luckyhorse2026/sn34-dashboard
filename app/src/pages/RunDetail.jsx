import React from "react";
import { DotTrack } from "../charts.jsx";
import { CATS, CAT_LABEL, CAT_COLOR, usd, num, signed, short, when, hrs, why, gateLabel, dsName, median, min, max, failName } from "../lib.js";

export default function RunDetail({ d, short: sid }) {
  const { runs, champRun, meta, completed } = d;
  const r = runs.find((x) => x.short === sid);
  if (!r) return <><h2 className="find">Run not found</h2><p className="lede"><a href="#runs">Back to all runs</a></p></>;
  const g = gateLabel(r);
  const isChamp = champRun && champRun.id === r.id;
  const contrib = CATS.map((c) => ({ c, v: r.dcats[c] ? r.dcats[c].nv * meta.weights[c] : null }));
  const cmax = Math.max(0.01, ...contrib.map((x) => Math.abs(x.v || 0)));
  const dsKeys = r.datasets.map((x) => `${x.cat}/${x.ds}`);

  return (
    <>
      <p className="sub"><a href="#runs">All runs</a> / {r.short}</p>
      <h2 className="find">{short(r.hotkey)}: {r.status === "completed" ? `${num(r.mean, 3)} mean score for ${usd(r.cost)}` : g.text}</h2>
      <p className="lede"><span className={`tag ${g.cls}`}>{g.text}</span> {why(r)}{isChamp ? " This is the current champion's run." : ""}</p>
      <div className="figs">
        <div className="fg"><b>{signed(r.nv)}</b><span>net value vs the champion of the time</span></div>
        <div className="fg"><b>{signed(r.lb)}</b><span>lower bound (needs over {meta.minNetValue})</span></div>
        <div className="fg"><b>{usd(r.cost)}</b><span>model spend{r.serviceCost != null ? ` + ${usd(r.serviceCost, 2)} service` : ""}</span></div>
        <div className="fg"><b>{hrs(r.wall)}</b><span>wall time</span></div>
        <div className="fg"><b>{when(r.createdAt)}</b><span>started (UTC)</span></div>
        <div className="fg"><b>{when(r.finishedAt)}</b><span>finished (UTC)</span></div>
      </div>
      <p className="sub" style={{ marginTop: -16 }}>Hotkey <span className="mono" style={{ overflowWrap: "anywhere" }}>{r.hotkey}</span> · run id <span className="mono" style={{ overflowWrap: "anywhere" }}>{r.id}</span></p>

      {r.status === "completed" && (
        <div className="grid2e sec">
          <section>
            <h3>Net value by category</h3>
            <p className="sub">Each category's net value times its weight; they add up to the run's {signed(r.nv)}.</p>
            <div className="rows">
              {contrib.map(({ c, v }) => (
                <div className="row" key={c} style={{ gridTemplateColumns: "7em minmax(0,1fr) 4.5em" }}>
                  <span>{CAT_LABEL[c]}</span>
                  <div style={{ position: "relative", height: 16 }}>
                    <div style={{ position: "absolute", left: "50%", top: -2, bottom: -2, width: 1, background: "var(--axis)" }} />
                    {v != null && <i style={{ position: "absolute", top: 1, height: 14, background: v >= 0 ? "var(--pos)" : "var(--neg)", left: v >= 0 ? "50%" : `${50 - (50 * Math.abs(v)) / cmax}%`, width: `${(50 * Math.abs(v)) / cmax}%`, borderRadius: v >= 0 ? "0 4px 4px 0" : "4px 0 0 4px" }} />}
                  </div>
                  <span className="mono" style={{ textAlign: "right" }}>{signed(v)}</span>
                </div>
              ))}
            </div>
            <ul className="legend" style={{ marginTop: 10 }}>
              <li><span className="sw sq" style={{ background: "var(--pos)" }} />Ahead of the champion</li>
              <li><span className="sw sq" style={{ background: "var(--neg)" }} />Behind</li>
            </ul>
          </section>
          <section>
            <h3>Category results</h3>
            <div className="scroll">
              <table>
                <thead><tr><th>Category</th><th className="n">Quality</th><th className="n">Floor</th><th className="n">Spend</th><th className="n">Time</th><th>Floors missed</th></tr></thead>
                <tbody>
                  {CATS.map((c) => (
                    <tr key={c}>
                      <td><span className="sw sq" style={{ background: CAT_COLOR[c], marginRight: 6 }} />{CAT_LABEL[c]}</td>
                      <td className="n">{num(r.cats[c]?.q, 3)}</td>
                      <td className="n">{num(meta.categories[c].qualityFloor, 3)}</td>
                      <td className="n">{usd(r.cats[c]?.cost)}</td>
                      <td className="n">{hrs(r.cats[c]?.time)}</td>
                      <td>{(r.dcats[c]?.failures || []).map(failName).join(", ") || "none"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {r.datasets.length > 0 && (
        <section className="sec">
          <h3>Per dataset: this run against the champion and the field</h3>
          <ul className="legend">
            <li><span className="sw" style={{ background: "var(--ink)" }} />This run</li>
            <li><span className="sw sq" style={{ background: "var(--claret)", transform: "rotate(45deg)" }} />Champion</li>
            <li><span className="sw sq" style={{ background: "var(--rule)", width: 18 }} />Range of all completed runs</li>
            <li><span style={{ display: "inline-block", width: 2, height: 12, background: "var(--ink2)" }} />Field median</li>
          </ul>
          <div className="scroll">
            <table>
              <thead><tr><th>Dataset</th><th className="n">Questions</th><th className="n">This run</th><th className="n">Champion</th><th className="n">Median</th><th style={{ width: "40%" }}>Position</th></tr></thead>
              <tbody>
                {r.datasets.map((x, i) => {
                  const key = dsKeys[i];
                  const all = completed.map((o) => o.datasets.find((y) => `${y.cat}/${y.ds}` === key)?.score).filter((v) => v != null);
                  const ch = champRun?.datasets.find((y) => `${y.cat}/${y.ds}` === key)?.score;
                  const lo = Math.max(0, Math.floor((Math.min(...all, x.score) - 0.02) * 20) / 20), hi = 1;
                  return (
                    <tr key={key}>
                      <td><span className="sw sq" style={{ background: CAT_COLOR[x.cat], marginRight: 6 }} />{dsName(x.ds)}{x.ds === "private" ? ` (${CAT_LABEL[x.cat]})` : ""}</td>
                      <td className="n">{x.n}</td>
                      <td className="n"><b>{num(x.score, 3)}</b></td>
                      <td className="n">{num(ch, 3)}</td>
                      <td className="n">{num(median(all), 3)}</td>
                      <td><DotTrack lo={lo} hi={hi} range={[min(all), max(all)]} median={median(all)} champ={ch} me={x.score} label={`${dsName(x.ds)} ${num(x.score, 3)}`} /><div className="why" style={{ display: "flex", justifyContent: "space-between" }}><span>{num(lo, 2)}</span><span>1.00</span></div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
