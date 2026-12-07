import React from "react";
import { CATS, CAT_LABEL, CAT_COLOR, num, usd, pct, hrs } from "../lib.js";

export default function Rules({ d }) {
  const { meta, completed } = d;
  const priv = Object.fromEntries(CATS.map((c) => [c, completed[0]?.datasets.find((x) => x.cat === c && x.ds === "private")?.n]));
  const P = meta.categories;
  const row = (label, f, fmt = (v) => num(v, 3)) => (
    <tr><td>{label}</td>{CATS.map((c) => <td key={c} className="n">{f(P[c], c) == null ? "—" : fmt(f(P[c], c))}</td>)}</tr>
  );
  return (
    <>
      <h2 className="find">A run must clear every floor, then beat the champion's recorded run by a lower bound over {meta.minNetValue}</h2>
      <p className="lede">The live policy of pack {meta.pack} ({meta.phase} phase). Floors follow the high-water mark: each new champion raises the reference to its own quality, so the bar only rises within a pack.</p>

      <div className="grid2e">
        <section id="steps">
          <h3>How a submission is judged</h3>
          <ol style={{ paddingLeft: 20, margin: "8px 0 0" }}>
            <li><b>Wording gate.</b> The service rewords and repeats questions; the router is rejected if rewording raises how often it changes its model choice by more than 20 points (95% confidence). About $1.2 and 6 minutes.</li>
            <li><b>Compliance review.</b> Trained weights must drive routing; benchmark detectors, memorised question-to-route tables and order tricks are banned.</li>
            <li><b>Full run.</b> {meta.packSize?.toLocaleString("en-US")} questions in three categories, the router picking a model and effort for every model turn. The service pays the providers and bills the miner.</li>
            <li><b>Gates.</b> Overall, private and (math) hard quality floors per category, and time limits.</li>
            <li><b>Net value.</b> Paired against the champion's recorded run: NV<sub>c</sub> = 100 · Σ[u·(g<sub>run</sub> − g<sub>champ</sub>) − (s<sub>run</sub> − s<sub>champ</sub>)/V<sub>c</sub>] / n<sub>c</sub>, with u = 2 on hard questions; NV = Σ weight<sub>c</sub> · NV<sub>c</sub>. Time is not priced.</li>
            <li><b>Promotion.</b> The {pct(meta.confidence, 0)} one-sided bootstrap lower bound ({meta.bootstrapSamples.toLocaleString("en-US")} samples) must exceed {meta.minNetValue}. Validators then weight the last three champions 85 / 10 / 5.</li>
          </ol>
        </section>
        <section id="router">
          <h3>What the router may do</h3>
          <ul style={{ paddingLeft: 20, margin: "8px 0 0" }}>
            <li>Return one provider, model and effort per model turn; agentic tasks are routed again every turn.</li>
            <li>No prompt edits, voting, escalation, retries or provider callbacks.</li>
            <li>Every choice must be declared in <code>models.json</code>; one optional fallback model.</li>
            <li>The worker has no network: package the weights (safetensors) and any embedder. Only numpy, safetensors and tiktoken are guaranteed in the runtime.</li>
            <li>ZIP up to 24 GiB and 4,096 files; inference may not depend on other questions or their order.</li>
          </ul>
        </section>
      </div>

      <section className="sec" id="policy">
        <h3>Policy numbers</h3>
        <div className="scroll">
          <table>
            <thead><tr><th>Parameter</th>{CATS.map((c) => <th key={c} className="n"><span className="sw sq" style={{ background: CAT_COLOR[c], marginRight: 6 }} />{CAT_LABEL[c]}</th>)}</tr></thead>
            <tbody>
              {row("Weight in NV", (p) => p.weight, (v) => pct(v, 0))}
              {row("Questions", (p) => p.questions, (v) => v)}
              {row("Private questions", (p, c) => priv[c], (v) => v)}
              {row("Hard questions", (p) => p.hardQuestions, (v) => v)}
              {row("Quality reference", (p) => p.qualityReference)}
              {row("Quality floor", (p) => p.qualityFloor)}
              {row("Private reference", (p) => p.privateQualityReference)}
              {row("Private floor", (p) => p.privateQualityFloor)}
              {row("Hard reference", (p) => p.hardQualityReference)}
              {row("Hard floor", (p) => p.hardQualityFloor)}
              {row("Calibration panel quality", (p) => p.calibrationQuality)}
              {row("Value per regular answer (V)", (p) => p.valueRegularUsd, (v) => usd(v, 3))}
              {row("Hard multiplier", (p) => p.hardMultiplier, (v) => `×${v}`)}
              {row("Floor margin: share of remaining error", (p) => p.tau?.share, (v) => pct(v, 0))}
              {row("Floor margin: min – max", (p) => p.tau && `${pct(p.tau.min, 0)} – ${pct(p.tau.max, 0)}`, (v) => v)}
              {row("Time limit", (p) => p.timeLimitSeconds, hrs)}
              {row("Panel leader's time", (p) => p.panelLeaderTimeSeconds, hrs)}
            </tbody>
          </table>
        </div>
        <p className="note">Floor = reference − clamp(share × (1 − reference), min, max). Hard questions are the ones the calibration panel did not solve.</p>
      </section>
    </>
  );
}
