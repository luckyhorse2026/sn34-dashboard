import React, { useMemo, useState } from "react";
import { CATS, CAT_LABEL, usd, num, signed, short, when, hrs, why, gateLabel } from "../lib.js";

const FILTERS = [["all", "All"], ["ours", "Ours"], ["promoted", "Promoted"], ["passed", "Passed gates"], ["failed", "Failed gates"], ["other", "Rejected or running"]];
const COLS = [
  ["createdAt", "Started", false], ["hotkey", "Hotkey", false], ["cost", "Spend", true], ["mean", "Mean", true],
  ["q_agentic", "Agentic", true], ["q_chat_qa", "Chat", true], ["q_math_code", "Math", true],
  ["nv", "Net value", true], ["lb", "Lower bnd", true], ["wall", "Wall time", true],
];

function val(r, k) {
  if (k.startsWith("q_")) return r.cats[k.slice(2)]?.q ?? null;
  return r[k] ?? null;
}

export default function Runs({ d }) {
  const { runs, champRun, meta } = d;
  const [f, setF] = useState("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState(["createdAt", -1]);
  const rows = useMemo(() => {
    let r = runs.filter((x) => {
      if (f === "ours") return x.ours;
      if (f === "promoted") return x.promoted;
      if (f === "passed") return x.status === "completed" && x.eligible;
      if (f === "failed") return x.status === "completed" && !x.eligible;
      if (f === "other") return x.status !== "completed";
      return true;
    });
    const s = q.trim().toLowerCase();
    if (s) r = r.filter((x) => x.hotkey.toLowerCase().includes(s) || x.id.toLowerCase().includes(s));
    const [k, dir] = sort;
    return [...r].sort((a, b) => {
      const va = val(a, k), vb = val(b, k);
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      return (va < vb ? -1 : va > vb ? 1 : 0) * dir;
    });
  }, [runs, f, q, sort]);
  const go = (r) => () => { window.location.hash = `run-${r.short}`; };
  const floors = Object.fromEntries(CATS.map((c) => [c, meta.categories[c].qualityFloor]));

  return (
    <>
      <h2 className="find">{runs.length} runs in {meta.pack}, {runs.filter((r) => r.promoted).length} promoted</h2>
      <p className="lede">Every submission the current pack has seen, including runs still in progress. Hotkeys listed in the optional local ours.json carry an “ours” tag. Category scores under their quality floor are marked with a ▼. Select a row for its per-dataset scores.</p>
      <div className="ctrl" role="group" aria-label="Filter runs">
        {FILTERS.map(([k, l]) => <button key={k} className="chip" aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}
        <input id="run-search" type="search" placeholder="Hotkey or run id" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search by hotkey or run id" />
        <span className="sub" style={{ margin: 0 }}>{rows.length} shown</span>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {COLS.map(([k, l, numeric]) => (
                <th key={k} className={numeric ? "n" : ""} aria-sort={sort[0] === k ? (sort[1] > 0 ? "ascending" : "descending") : "none"}>
                  <button onClick={() => setSort([k, sort[0] === k ? -sort[1] : numeric ? -1 : 1])}>{l}{sort[0] === k ? (sort[1] > 0 ? " ↑" : " ↓") : ""}</button>
                </th>
              ))}
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const g = gateLabel(r);
              return (
                <tr key={r.id} className={"click" + (champRun && r.id === champRun.id ? " hl" : "")} tabIndex={0} onClick={go(r)} onKeyDown={(e) => e.key === "Enter" && go(r)()}>
                  <td className="mono" style={{ whiteSpace: "nowrap" }}>{when(r.createdAt)}</td>
                  <td className="hk">{short(r.hotkey)}{r.ours ? <span className="tag ours">ours</span> : null}</td>
                  <td className="n">{usd(r.cost)}</td>
                  <td className="n">{num(r.mean, 3)}</td>
                  {["agentic", "chat_qa", "math_code"].map((c) => {
                    const v = r.cats[c]?.q;
                    const low = v != null && v < floors[c];
                    return <td key={c} className="n" title={`${CAT_LABEL[c]} floor ${num(floors[c], 3)}`}>{num(v, 3)}{low ? " ▼" : ""}</td>;
                  })}
                  <td className="n">{signed(r.nv)}</td>
                  <td className="n">{signed(r.lb)}</td>
                  <td className="n">{hrs(r.wall)}</td>
                  <td style={{ minWidth: "14em" }}><span className={`tag ${g.cls}`}>{g.text}</span><div className="why">{why(r)}</div></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="note">Net value is measured against the champion that held the seat when the run was judged, so it is not comparable across champions. The lower bound is the 70% one-sided bootstrap bound; promotion needs it above {meta.minNetValue}.</p>
    </>
  );
}
