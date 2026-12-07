export const CATS = ["chat_qa", "math_code", "agentic"];
export const CAT_LABEL = { chat_qa: "Chat", math_code: "Math & code", agentic: "Agentic" };
export const CAT_COLOR = { chat_qa: "var(--c1)", math_code: "var(--c2)", agentic: "var(--c3)" };
export const Z70 = 0.5244; // one-sided 70% normal quantile used by the lower bound

const MINUS = "−";
export const num = (x, d = 2) => (x == null || Number.isNaN(x) ? "—" : x.toFixed(d).replace("-", MINUS));
export const signed = (x, d = 2) => (x == null ? "—" : (x > 0 ? "+" : x < 0 ? MINUS : "") + Math.abs(x).toFixed(d));
export const usd = (x, d = 1) => (x == null ? "—" : (x < 0 ? MINUS : "") + "$" + Math.abs(x).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }));
export const pct = (x, d = 1) => (x == null ? "—" : (100 * x).toFixed(d) + "%");
export const int = (x) => (x == null ? "—" : Math.round(x).toLocaleString("en-US"));
export const short = (hk) => (hk ? hk.slice(0, 8) : "—");

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const when = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
};
export const day = (iso) => {
  const d = new Date(iso);
  return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}`;
};
export const hrs = (sec) => (sec == null ? "—" : sec >= 86400 * 2 ? (sec / 86400).toFixed(1) + " d" : (sec / 3600).toFixed(1) + " h");
export const hoursBetween = (a, b) => (new Date(b) - new Date(a)) / 3600000;

export function median(xs) {
  const v = xs.filter((x) => x != null && !Number.isNaN(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}
export const sum = (xs) => xs.reduce((a, b) => a + (b || 0), 0);
export const max = (xs) => xs.reduce((a, b) => (b != null && (a == null || b > a) ? b : a), null);
export const min = (xs) => xs.reduce((a, b) => (b != null && (a == null || b < a) ? b : a), null);

// Normal CDF (Abramowitz–Stegun 7.1.26)
export function phi(x) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(x * x) / 2);
  return x >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

export const DS_LABEL = {
  bfcl: "BFCL", private: "Private", bbeh: "BBEH", hle: "HLE", hotpotqa: "HotpotQA", ifeval: "IFEval",
  medqa: "MedQA", mmlu_pro: "MMLU-Pro", simpleqa_verified: "SimpleQA", arxivmath: "arXivMath",
  bigcodebench: "BigCodeBench", ds1000: "DS-1000", math: "MATH",
};
export const dsName = (d) => DS_LABEL[d] || d;

// one compact reason line for a failed run
export function why(run) {
  if (run.status === "rejected") return run.reason || "Rejected";
  if (run.promoted) return "Promoted to the champion seat";
  if (run.status !== "completed") return "";
  if (!run.reasons || !run.reasons.length) return "";
  const fails = [];
  for (const c of CATS) {
    const f = (run.dcats?.[c]?.failures) || [];
    if (f.length) fails.push(`${CAT_LABEL[c]} ${f.map(failName).join(" + ")}`);
  }
  if (fails.length) return "Below floor: " + fails.join("; ");
  return run.reasons.map((r) => r.replace("net-value lower bound does not exceed the minimum", "Lower bound under the 0.2 bar")
    .replace("net-value lower bound exceeds the minimum", "Lower bound over the 0.2 bar")).join("; ");
}

export function failName(f) {
  if (f.startsWith("private")) return "private";
  if (f.startsWith("hard")) return "hard";
  if (f.startsWith("quality")) return "overall";
  return f;
}

export function gateLabel(run) {
  if (run.status === "rejected") return { cls: "bad", text: "Rejected" };
  if (run.status !== "completed") return { cls: "dim", text: run.status[0].toUpperCase() + run.status.slice(1) };
  if (run.promoted) return { cls: "win", text: "Promoted" };
  if (run.eligible) return { cls: "dim", text: "Passed gates" };
  return { cls: "bad", text: "Failed gates" };
}
