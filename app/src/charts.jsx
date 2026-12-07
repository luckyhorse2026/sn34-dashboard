import React, { useEffect, useRef, useState } from "react";

export function useSize() {
  const ref = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const obs = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return [ref, size];
}

function niceTicks(lo, hi, n) {
  const span = hi - lo || 1;
  const step0 = span / Math.max(1, n);
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) || step0;
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

export function Tip({ tip }) {
  if (!tip) return null;
  const left = Math.min(Math.max(tip.x + 14, 4), Math.max(4, tip.w - 250));
  const top = tip.y > tip.h * 0.6 ? tip.y - 90 : tip.y + 14;
  return (
    <div className="tip" style={{ left, top }} role="status">
      {tip.lines.map((l, i) => (i === 0 ? <b key={i}>{l}</b> : <div key={i}>{l}</div>))}
    </div>
  );
}

/* Scatter: points [{x,y,kind,label,lines,onClick,big}]; kind in base|win|fail|champ */
export function Scatter({ points, xLabel, yLabel, xFmt, yFmt, height }) {
  const [ref, { w, h }] = useSize();
  const [tip, setTip] = useState(null);
  const H = height || h;
  const m = { l: 52, r: 16, t: 14, b: 44 };
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const xpad = (x1 - x0) * 0.06 || 1, ypad = (y1 - y0) * 0.08 || 0.01;
  const X = (v) => m.l + ((v - (x0 - xpad)) / (x1 - x0 + 2 * xpad)) * (w - m.l - m.r);
  const Y = (v) => H - m.b - ((v - (y0 - ypad)) / (y1 - y0 + 2 * ypad)) * (H - m.t - m.b);
  const xt = niceTicks(x0 - xpad, x1 + xpad, w < 520 ? 3 : 6);
  const yt = niceTicks(y0 - ypad, y1 + ypad, 5);
  const show = (p, e) => {
    const r = ref.current.getBoundingClientRect();
    const cx = e && e.clientX != null ? e.clientX - r.left : X(p.x);
    const cy = e && e.clientY != null ? e.clientY - r.top : Y(p.y);
    setTip({ x: cx, y: cy, w, h: H, lines: p.lines });
  };
  const order = { base: 0, fail: 1, win: 2, champ: 3 };
  const sorted = [...points].sort((a, b) => order[a.kind] - order[b.kind]);
  return (
    <div className="fig" ref={ref} style={height ? { height } : null} onPointerLeave={() => setTip(null)}>
      {w > 0 && (
        <svg role="img" aria-label={`${yLabel} against ${xLabel}`}>
          {yt.map((t) => (
            <g key={"y" + t}>
              <line x1={m.l} x2={w - m.r} y1={Y(t)} y2={Y(t)} stroke="var(--rule)" />
              <text x={m.l - 8} y={Y(t) + 4} textAnchor="end">{yFmt(t)}</text>
            </g>
          ))}
          {xt.map((t) => (
            <text key={"x" + t} x={X(t)} y={H - m.b + 18} textAnchor="middle">{xFmt(t)}</text>
          ))}
          <line x1={m.l} x2={w - m.r} y1={H - m.b} y2={H - m.b} stroke="var(--axis)" />
          <text x={w - m.r} y={H - 6} textAnchor="end">{xLabel}</text>
          <text x={m.l} y={m.t - 2} textAnchor="start" dy="-2">{yLabel}</text>
          {sorted.map((p, i) => {
            const r = p.kind === "champ" ? 7 : p.kind === "win" ? 6 : 5;
            const fill = p.kind === "champ" || p.kind === "win" ? "var(--claret)" : p.kind === "fail" ? "transparent" : "var(--dot)";
            const stroke = p.kind === "fail" ? "var(--dot)" : "var(--bg)";
            return (
              <g key={i} tabIndex={0} role="button" aria-label={p.lines.join(", ")} style={{ cursor: p.onClick ? "pointer" : "default" }}
                onPointerMove={(e) => show(p, e)} onFocus={() => show(p)} onBlur={() => setTip(null)}
                onClick={p.onClick} onKeyDown={(e) => { if (e.key === "Enter" && p.onClick) p.onClick(); }}>
                <circle cx={X(p.x)} cy={Y(p.y)} r={14} fill="transparent" />
                <circle cx={X(p.x)} cy={Y(p.y)} r={r} fill={fill} stroke={stroke} strokeWidth={2} />
              </g>
            );
          })}
          {points.filter((p) => p.label).map((p, i) => {
            const right = X(p.x) > w * 0.7;
            return (
              <text key={"l" + i} className="lab" x={X(p.x) + (right ? -12 : 12)} y={Y(p.y) - 10} textAnchor={right ? "end" : "start"}>{p.label}</text>
            );
          })}
        </svg>
      )}
      <Tip tip={tip} />
    </div>
  );
}

/* Columns: one series of counts per bucket, [{key,label,value,lines}] */
export function Columns({ data, height = 240, fmt = (v) => v, color = "var(--c1)", marks = [] }) {
  const [ref, { w }] = useSize();
  const [tip, setTip] = useState(null);
  const m = { l: 40, r: 8, t: 12, b: 30 };
  const top = Math.max(1, ...data.map((d) => d.value));
  const yt = niceTicks(0, top, 4);
  const yMax = Math.max(top, yt[yt.length - 1]);
  const band = (w - m.l - m.r) / Math.max(1, data.length);
  const bw = Math.min(24, Math.max(2, band - 2));
  const Y = (v) => height - m.b - (v / yMax) * (height - m.t - m.b);
  const every = Math.ceil(data.length / Math.max(1, Math.floor((w - m.l) / 64)));
  return (
    <div className="fig" ref={ref} style={{ height }} onPointerLeave={() => setTip(null)}>
      {w > 0 && (
        <svg role="img" aria-label="column chart">
          {yt.map((t) => (
            <g key={t}>
              <line x1={m.l} x2={w - m.r} y1={Y(t)} y2={Y(t)} stroke="var(--rule)" />
              <text x={m.l - 6} y={Y(t) + 4} textAnchor="end">{fmt(t)}</text>
            </g>
          ))}
          {marks.map((mk) => {
            const i = data.findIndex((d) => d.key === mk.key);
            if (i < 0) return null;
            const x = m.l + i * band;
            return (
              <g key={mk.key}>
                <line x1={x} x2={x} y1={m.t} y2={height - m.b} stroke="var(--axis)" />
                <text className="lab" x={x + 4} y={m.t + 10}>{mk.label}</text>
              </g>
            );
          })}
          {data.map((d, i) => {
            const x = m.l + i * band + (band - bw) / 2, y = Y(d.value), hgt = height - m.b - y;
            const r = Math.min(4, bw / 2, hgt);
            return (
              <g key={d.key} tabIndex={0} aria-label={d.lines.join(", ")}
                onPointerMove={(e) => { const b = ref.current.getBoundingClientRect(); setTip({ x: e.clientX - b.left, y: e.clientY - b.top, w, h: height, lines: d.lines }); }}
                onFocus={() => setTip({ x: x, y: y, w, h: height, lines: d.lines })} onBlur={() => setTip(null)}>
                <rect x={m.l + i * band} y={m.t} width={band} height={height - m.t - m.b} fill="transparent" />
                {hgt > 0 && <path d={`M${x},${height - m.b}V${y + r}Q${x},${y} ${x + r},${y}H${x + bw - r}Q${x + bw},${y} ${x + bw},${y + r}V${height - m.b}Z`} fill={d.color || color} />}
              </g>
            );
          })}
          <line x1={m.l} x2={w - m.r} y1={height - m.b} y2={height - m.b} stroke="var(--axis)" />
          {data.map((d, i) => (i % every === 0 ? <text key={"t" + d.key} x={m.l + i * band + band / 2} y={height - 10} textAnchor="middle">{d.label}</text> : null))}
        </svg>
      )}
      <Tip tip={tip} />
    </div>
  );
}

/* HTML bar rows with % widths */
export function BarRows({ rows, color = "var(--c1)", fmt }) {
  const top = Math.max(...rows.map((r) => Math.abs(r.value)), 1e-9);
  return (
    <div className="rows">
      {rows.map((r) => (
        <div className="row" key={r.key} title={r.title || ""}>
          <span className="hk" style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{r.label}</span>
          <div className="bar"><i style={{ width: `${(100 * Math.abs(r.value)) / top}%`, background: r.color || color }} /></div>
          <span className="mono" style={{ whiteSpace: "nowrap" }}>{fmt(r.value)}</span>
        </div>
      ))}
    </div>
  );
}

/* Dot track: one dataset row; marks positions on [lo, hi] */
export function DotTrack({ lo, hi, range, median, champ, me, label }) {
  const P = (v) => `${(100 * (v - lo)) / (hi - lo || 1)}%`;
  return (
    <div className="dots" aria-label={label}>
      <div className="trk" />
      {range && <div className="rng" style={{ left: P(range[0]), width: `calc(${P(range[1])} - ${P(range[0])})` }} />}
      {median != null && <span className="mk md" style={{ left: P(median) }} />}
      {champ != null && <span className="mk ch" style={{ left: P(champ) }} />}
      {me != null && <span className="mk me" style={{ left: P(me) }} />}
    </div>
  );
}
