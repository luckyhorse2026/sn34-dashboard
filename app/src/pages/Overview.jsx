import React from "react";
import { Scatter } from "../charts.jsx";
import { CATS, CAT_LABEL, CAT_COLOR, Z70, usd, pct, num, signed, short, when, hoursBetween, median, sum, why, gateLabel } from "../lib.js";

export default function Overview({ d }) {
  const { meta, runs, completed, champRun, champProm, chain, se } = d;
  const seatTao = chain.seats[0]?.taoPerDay;
  const inSeat = champProm ? hoursBetween(champProm.promotedAt, meta.fetchedAt) : null;
  const spend = sum(runs.map((r) => r.cost));
  const promos = completed.filter((r) => r.promoted).length;
  const need = meta.minNetValue + Z70 * se;
  const go = (r) => () => { window.location.hash = `run-${r.short}`; };

  const points = completed.map((r) => ({
    x: r.cost, y: r.mean,
    kind: champRun && r.id === champRun.id ? "champ" : r.promoted ? "win" : r.eligible ? "base" : "fail",
    label: champRun && r.id === champRun.id ? `Champion ${short(r.hotkey)}` : null,
    lines: [`${short(r.hotkey)} · ${usd(r.cost)}`, `Mean score ${num(r.mean, 3)}`, `Net value ${signed(r.nv)}`, gateLabel(r).text, `Started ${when(r.createdAt)} UTC`],
    onClick: go(r),
  }));
  const cheaperBetter = champRun ? completed.filter((r) => r.mean >= champRun.mean && r.cost < champRun.cost).length : 0;
  const latest = [...runs].sort((a, b) => (b.finishedAt || b.createdAt).localeCompare(a.finishedAt || a.createdAt)).slice(0, 8);

  return (
    <>
      <h2 className="find">
        {champRun ? `${short(champRun.hotkey)} holds the seat with ${pct(champRun.mean)} quality for ${usd(champRun.cost)}` : "No champion in this pack yet"}
      </h2>
      <p className="lede">
        {champRun && <>Promoted {when(champProm?.promotedAt)} UTC with net value {signed(champRun.nv)} (lower bound {signed(champRun.lb)}) over the champion before it. </>}
        {cheaperBetter === 0 && champRun ? "No completed run in this pack matched its quality for less money. " : ""}
        Agentic tasks take {champRun ? pct(champRun.cats.agentic.cost / champRun.cost, 0) : "most"} of its bill.
      </p>

      <div className="figs">
        <div className="fg"><b>{num(seatTao, 1)} TAO</b><span>a day to the 85% seat</span></div>
        <div className="fg"><b>{inSeat == null ? "—" : `${num(inSeat, 1)} h`}</b><span>champion in the seat so far</span></div>
        <div className="fg"><b>{completed.length} runs</b><span>{promos} promoted · {runs.length - completed.length} other</span></div>
        <div className="fg"><b>{usd(spend, 0)}</b><span>field model spend this pack</span></div>
        <div className="fg"><b>{usd(median(completed.map((r) => r.cost)), 0)}</b><span>median cost of a run</span></div>
        <div className="fg"><b>{signed(need, 2)}</b><span>net value needed to promote at even odds</span></div>
      </div>

      <div className="grid2">
        <section id="field">
          <h3>Every completed run this pack: cost against quality</h3>
          <p className="sub">Higher and further left is better. Select a dot for the run's detail.</p>
          <ul className="legend">
            <li><span className="sw" style={{ background: "var(--claret)" }} />Promoted (larger: current champion)</li>
            <li><span className="sw" style={{ background: "var(--dot)" }} />Passed every quality floor</li>
            <li><span className="sw ring" />Failed a floor</li>
          </ul>
          <Scatter points={points} xLabel="Model spend per run (USD)" yLabel="Mean score over 2,001 questions" xFmt={(v) => `$${v}`} yFmt={(v) => v.toFixed(2)} />
        </section>

        <aside className="panel" id="seat">
          <h3>Where the champion's money goes</h3>
          {champRun && (
            <>
              <div className="seg" role="img" aria-label="Champion spend by category">
                {CATS.map((c) => <i key={c} title={`${CAT_LABEL[c]} ${usd(champRun.cats[c].cost)}`} style={{ width: `${(100 * champRun.cats[c].cost) / champRun.cost}%`, background: CAT_COLOR[c], borderRadius: 2 }} />)}
              </div>
              <table style={{ marginTop: 10 }}>
                <thead><tr><th>Category</th><th className="n">Spend</th><th className="n">Quality</th><th className="n">Floor</th></tr></thead>
                <tbody>
                  {CATS.map((c) => (
                    <tr key={c}>
                      <td><span className="sw sq" style={{ background: CAT_COLOR[c], marginRight: 6 }} />{CAT_LABEL[c]}</td>
                      <td className="n">{usd(champRun.cats[c].cost)}</td>
                      <td className="n">{num(champRun.cats[c].q, 3)}</td>
                      <td className="n">{num(meta.categories[c].qualityFloor, 3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          <h3 style={{ marginTop: 20 }}>Seats paid by validators</h3>
          <table>
            <thead><tr><th>Seat</th><th>Hotkey</th><th className="n">UID</th><th className="n">TAO/day</th></tr></thead>
            <tbody>
              {chain.seats.map((s) => (
                <tr key={s.hotkey}>
                  <td>{Math.round(s.weight * 100)}%</td>
                  <td className="hk">{short(s.hotkey)}</td>
                  <td className="n">{s.uid ?? "—"}</td>
                  <td className="n">{num(s.taoPerDay, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="note">TAO/day = miner pool {Math.round(chain.minerPoolAlphaPerDay).toLocaleString("en-US")} α/day × seat share × {chain.priceTaoPerAlpha.toFixed(5)} TAO/α.</p>
        </aside>
      </div>

      <section className="sec" id="latest">
        <h3>Latest runs</h3>
        <p className="sub">Newest first. <a href="#runs">All {runs.length} runs of this pack</a></p>
        <div className="scroll">
          <table>
            <thead><tr><th>Finished</th><th>Hotkey</th><th className="n">Spend</th><th className="n">Mean</th><th className="n">Net value</th><th>Result</th></tr></thead>
            <tbody>
              {latest.map((r) => {
                const g = gateLabel(r);
                return (
                  <tr key={r.id} className={"click" + (champRun && r.id === champRun.id ? " hl" : "")} tabIndex={0} onClick={go(r)} onKeyDown={(e) => e.key === "Enter" && go(r)()}>
                    <td className="mono">{when(r.finishedAt || r.createdAt)}</td>
                    <td className="hk">{short(r.hotkey)}</td>
                    <td className="n">{usd(r.cost)}</td>
                    <td className="n">{num(r.mean, 3)}</td>
                    <td className="n">{signed(r.nv)}</td>
                    <td><span className={`tag ${g.cls}`}>{g.text}</span><div className="why">{why(r)}</div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
