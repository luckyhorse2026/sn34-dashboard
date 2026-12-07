import React, { useState } from "react";
import { CATS, CAT_LABEL, CAT_COLOR, Z70, num, signed, usd, pct, phi, median, hoursBetween } from "../lib.js";

const PRESETS = [
  ["Same quality, $10 cheaper", { agentic: [0, -10], chat_qa: [0, 0], math_code: [0, 0] }],
  ["Same quality, $30 cheaper", { agentic: [0, -30], chat_qa: [0, 0], math_code: [0, 0] }],
  ["+9 agentic answers", { agentic: [9, 0], chat_qa: [0, 0], math_code: [0, 0] }],
  ["+5 agentic, +10 chat, +$15", { agentic: [5, 10], chat_qa: [10, 5], math_code: [0, 0] }],
];

export default function Economics({ d }) {
  const { meta, chain, se, seN, promotions } = d;
  const [inp, setInp] = useState(PRESETS[2][1]);
  const [sev, setSev] = useState(Number(se.toFixed(2)));
  const [tenure, setTenure] = useState(30);
  const nv = CATS.reduce((a, c) => a + inp[c][0] * meta.categories[c].nvPerAnswer - inp[c][1] * meta.categories[c].nvPerDollar, 0);
  const lb = nv - Z70 * sev;
  const p = phi((nv - meta.minNetValue - Z70 * sev) / sev);
  const set = (c, i) => (e) => { const v = Number(e.target.value); setInp({ ...inp, [c]: inp[c].map((x, j) => (j === i ? (Number.isFinite(v) ? v : 0) : x)) }); };
  const seat = chain.seats.map((s) => s.taoPerDay);
  const winTao = (seat[0] || 0) * tenure / 24 + (seat[1] || 0) + (seat[2] || 0);
  const tenures = promotions.map((pr, i) => (promotions[i + 1] ? hoursBetween(pr.promotedAt, promotions[i + 1].promotedAt) : null)).filter((x) => x != null);
  const sell = (a) => chain.taoIn - (chain.taoIn * chain.alphaIn) / (chain.alphaIn + a);
  const day85 = chain.seats[0]?.alphaPerDay || 0;

  return (
    <>
      <h2 className="find">One extra agentic answer is worth {usd(meta.categories.agentic.valueRegularUsd, 2)} of spend; $1 costs {num(meta.categories.chat_qa.nvPerDollar, 4)} net value</h2>
      <p className="lede">The score trades answers against dollars at a fixed rate per category. Promotion needs the 70% lower bound of net value over {meta.minNetValue}; with a run-to-run spread of about {num(sev, 2)} that means a true edge of about {signed(meta.minNetValue + Z70 * sev)} to win half the time.</p>

      <section className="calc panel" id="calculator">
        <div>
          <h3>What would a router like this score against the champion?</h3>
          <p className="sub">Change in correct answers and in spend, per category, relative to the champion's run.</p>
          <div className="ctrl" role="group" aria-label="Presets">
            {PRESETS.map(([l, v]) => <button key={l} className="chip" aria-pressed={JSON.stringify(v) === JSON.stringify(inp)} onClick={() => setInp(v)}>{l}</button>)}
          </div>
          <div className="inp" style={{ fontWeight: 600, color: "var(--ink2)" }}><span>Category</span><span>Answers ±</span><span>Spend ± $</span></div>
          {CATS.map((c) => (
            <div className="inp" key={c} style={{ marginTop: 6 }}>
              <label htmlFor={`a-${c}`}><span className="sw sq" style={{ background: CAT_COLOR[c], marginRight: 6 }} />{CAT_LABEL[c]}</label>
              <input id={`a-${c}`} type="number" step="1" value={inp[c][0]} onChange={set(c, 0)} />
              <input id={`s-${c}`} type="number" step="1" value={inp[c][1]} onChange={set(c, 1)} aria-label={`${CAT_LABEL[c]} spend change`} />
            </div>
          ))}
          <div className="inp" style={{ marginTop: 10 }}>
            <label htmlFor="se">Spread (standard error of net value)</label>
            <input id="se" type="number" step="0.05" min="0.1" value={sev} onChange={(e) => setSev(Math.max(0.1, Number(e.target.value) || 0.1))} />
            <span className="why">field median {num(se, 2)} from {seN} runs</span>
          </div>
        </div>
        <div>
          <p className="sub" style={{ marginBottom: 4 }}>Chance of promotion</p>
          <div className="big">{pct(p, 0)}</div>
          <dl className="dl" style={{ marginTop: 14 }}>
            <dt>Expected net value</dt><dd className="mono">{signed(nv)}</dd>
            <dt>Expected lower bound</dt><dd className="mono">{signed(lb)} (needs over {meta.minNetValue})</dd>
            <dt>Worked as</dt><dd>Σ answers × NV per answer − Σ spend × NV per dollar; chance = Φ((NV − {meta.minNetValue} − {Z70}·SE) / SE)</dd>
          </dl>
          <p className="note">Hard questions count double, so real gains on hard items are worth more than shown. Every category floor must also pass.</p>
        </div>
      </section>

      <section className="sec" id="rates">
        <h3>The exchange rate, per category</h3>
        <div className="scroll">
          <table>
            <thead><tr><th>Category</th><th className="n">Weight</th><th className="n">Questions</th><th className="n">Hard</th><th className="n">$ per answer (V)</th><th className="n">NV per answer</th><th className="n">NV per hard answer</th><th className="n">NV per $1</th></tr></thead>
            <tbody>
              {CATS.map((c) => {
                const k = meta.categories[c];
                return (
                  <tr key={c}>
                    <td><span className="sw sq" style={{ background: CAT_COLOR[c], marginRight: 6 }} />{CAT_LABEL[c]}</td>
                    <td className="n">{pct(k.weight, 0)}</td><td className="n">{k.questions}</td><td className="n">{k.hardQuestions}</td>
                    <td className="n">{usd(k.valueRegularUsd, 3)}</td><td className="n">{num(k.nvPerAnswer, 4)}</td>
                    <td className="n">{num(k.nvPerHardAnswer, 4)}</td><td className="n">{num(k.nvPerDollar, 4)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid2e sec">
        <section id="income">
          <h3>What a win pays</h3>
          <p className="sub">The 85% seat until someone beats it, then a day in each lower seat (about one promotion a day lately).</p>
          <label htmlFor="ten" className="sub" style={{ display: "block" }}>Hours in the champion seat: <b>{tenure} h</b> (past reigns: {tenures.map((t) => Math.round(t)).join(", ")} h; median {Math.round(median(tenures))} h)</label>
          <input id="ten" type="range" min="1" max="120" step="1" value={tenure} onChange={(e) => setTenure(Number(e.target.value))} />
          <div className="big" style={{ marginTop: 8 }}>{num(winTao, 1)} TAO</div>
          <p className="note">{num(seat[0], 1)} TAO/day × {tenure} h + {num(seat[1], 1)} + {num(seat[2], 1)} TAO for a day each in the 10% and 5% seats.</p>
        </section>
        <section id="chain">
          <h3>Chain facts</h3>
          <dl className="dl">
            <dt>Alpha price</dt><dd className="mono">{chain.priceTaoPerAlpha.toFixed(5)} TAO</dd>
            <dt>Miner pool</dt><dd className="mono">{Math.round(chain.minerPoolAlphaPerDay).toLocaleString("en-US")} α/day</dd>
            <dt>Pool depth</dt><dd className="mono">{Math.round(chain.taoIn).toLocaleString("en-US")} TAO · {Math.round(chain.alphaIn).toLocaleString("en-US")} α</dd>
            <dt>Selling a day at 85%</dt><dd className="mono">{Math.round(day85).toLocaleString("en-US")} α → {num(sell(day85), 2)} TAO (spot {num(day85 * chain.priceTaoPerAlpha, 2)})</dd>
            <dt>Registration burn</dt><dd className="mono">{num(chain.burnTao, 2)} TAO</dd>
            <dt>UIDs</dt><dd className="mono">{chain.nUids} (all slots full)</dd>
            <dt>Tempo</dt><dd className="mono">{chain.tempo} blocks · {num(chain.temposPerDay, 1)} a day</dd>
          </dl>
        </section>
      </div>
    </>
  );
}
