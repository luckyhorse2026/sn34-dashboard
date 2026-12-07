import React from "react";
import { Columns } from "../charts.jsx";
import { usd, num, signed, short, when, day, hoursBetween, median, sum } from "../lib.js";

export default function History({ d }) {
  const { promotions, history, meta, seat } = d;
  const reigns = promotions.map((p, i) => {
    const next = promotions[i + 1];
    const end = next ? next.promotedAt : meta.fetchedAt;
    return { ...p, end, ongoing: !next, hours: hoursBetween(p.promotedAt, end) };
  });
  const longest = Math.max(...reigns.map((r) => r.hours));
  const li = reigns.findIndex((r) => r.hours === longest);
  const crossed = li >= 0 && reigns[li + 1] && reigns[li + 1].pack !== reigns[li].pack ? reigns[li] : null;

  // runs per UTC day, with pack starts marked
  const byDay = new Map();
  for (const h of history) {
    const k = h.createdAt.slice(0, 10);
    byDay.set(k, (byDay.get(k) || 0) + 1);
  }
  const days = [];
  if (history.length) {
    const start = new Date(history[0].createdAt.slice(0, 10) + "T00:00:00Z");
    const stop = new Date(history[history.length - 1].createdAt.slice(0, 10) + "T00:00:00Z");
    for (let t = start; t <= stop; t = new Date(t.getTime() + 86400000)) {
      const k = t.toISOString().slice(0, 10);
      const n = byDay.get(k) || 0;
      days.push({ key: k, label: day(k + "T00:00:00Z"), value: n, lines: [`${n} runs`, day(k + "T00:00:00Z")] });
    }
  }
  const packs = [];
  for (const h of history) {
    let p = packs.find((x) => x.pack === h.pack);
    if (!p) packs.push((p = { pack: h.pack, runs: [], first: h.createdAt }));
    p.runs.push(h);
  }
  const marks = packs.map((p) => ({ key: p.first.slice(0, 10), label: (p.pack || "").replace("competition-", "") }));

  return (
    <>
      <h2 className="find">{reigns.length} champions on record; the median reign is {Math.round(median(reigns.filter((r) => !r.ongoing).map((r) => r.hours)))} hours</h2>
      <p className="lede">
        A champion either falls within a couple of hours, to a run already in flight, or holds for a day or more.
        {crossed ? ` The longest reign (${short(crossed.hotkey)}, ${Math.round(crossed.hours)} h) ran across a pack change: the old champion keeps the seat until the new pack's first promotion.` : ""}
      </p>

      <section id="reigns">
        <h3>Reigns</h3>
        <div className="scroll">
          <table>
            <thead><tr><th>Champion</th><th>Pack</th><th>Promoted (UTC)</th><th className="n">Hours held</th><th style={{ width: "30%" }}></th><th className="n">Run spend</th><th className="n">NV</th><th className="n">Lower bnd</th></tr></thead>
            <tbody>
              {[...reigns].reverse().map((r) => (
                <tr key={r.id} className={r.ongoing && seat && r.hotkey === seat.hotkey ? "hl" : ""}>
                  <td className="hk">{short(r.hotkey)}</td>
                  <td>{(r.pack || "").replace("competition-", "")}</td>
                  <td className="mono" style={{ whiteSpace: "nowrap" }}>{when(r.promotedAt)}</td>
                  <td className="n">{num(r.hours, 1)}{r.ongoing ? "+" : ""}</td>
                  <td><div className="bar"><i style={{ width: `${(100 * r.hours) / longest}%`, background: r.ongoing ? "var(--claret)" : "var(--c1)" }} /></div></td>
                  <td className="n">{usd(r.cost)}</td>
                  <td className="n">{signed(r.nv)}</td>
                  <td className="n">{signed(r.lb)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">The current reign (claret) is counted to the snapshot time. A pack's first champion has no net value: there was no incumbent to beat. Older packs' champions are not in our records.</p>
      </section>

      <section className="sec" id="activity">
        <h3>Runs started per day</h3>
        <p className="sub">The {history.length} newest runs the API lists; lines mark the first run of each pack.</p>
        <Columns data={days} marks={marks} />
      </section>

      <section className="sec" id="packs">
        <h3>Packs</h3>
        <div className="scroll">
          <table>
            <thead><tr><th>Pack</th><th>First run</th><th className="n">Runs</th><th className="n">Completed</th><th className="n">Rejected</th><th className="n">Hotkeys</th><th className="n">Median spend</th><th className="n">Total spend</th><th className="n">Median agentic quality</th></tr></thead>
            <tbody>
              {[...packs].reverse().map((p) => {
                const done = p.runs.filter((r) => r.status === "completed");
                return (
                  <tr key={p.pack} className={p.pack === meta.pack ? "hl" : ""}>
                    <td>{(p.pack || "").replace("competition-", "")}</td>
                    <td className="mono">{day(p.first)}</td>
                    <td className="n">{p.runs.length}</td>
                    <td className="n">{done.length}</td>
                    <td className="n">{p.runs.filter((r) => r.status === "rejected").length}</td>
                    <td className="n">{new Set(p.runs.map((r) => r.hotkey)).size}</td>
                    <td className="n">{usd(median(done.map((r) => r.cost)), 0)}</td>
                    <td className="n">{usd(sum(p.runs.map((r) => r.cost)), 0)}</td>
                    <td className="n">{num(median(done.map((r) => r.cats.agentic?.q)), 3)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="note">The oldest pack in the list is cut off where the API's 500-run window ends.</p>
      </section>
    </>
  );
}
