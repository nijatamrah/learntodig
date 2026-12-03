'use client';

import { useMemo, useState } from 'react';
import { FRAME } from '@/lib/petrel/core';
import { StructureModel } from '@/lib/petrel/structure';
import { Well } from '@/lib/petrel/wells';

const S = 0.1; // metres → svg units
const W = (FRAME.xMax - FRAME.xMin) * S;
const H = (FRAME.yMax - FRAME.yMin) * S;
const sx = (x: number) => x * S;
const sy = (y: number) => (FRAME.yMax - y) * S;

export default function MapView({
  structure,
  wells = [],
  showContact = true,
}: {
  structure: StructureModel;
  wells?: Well[];
  showContact?: boolean;
}) {
  const [hover, setHover] = useState<{ x: number; y: number; depth: number; thick: number } | null>(null);

  const { min, max } = useMemo(() => {
    let lo = Infinity, hi = -Infinity;
    for (const row of structure.depth) for (const d of row) { lo = Math.min(lo, d); hi = Math.max(hi, d); }
    return { min: lo, max: hi };
  }, [structure]);

  const color = (d: number) => {
    const t = (d - min) / (max - min || 1);
    return `hsl(${Math.round(18 + t * 200)} 70% ${Math.round(52 - t * 8)}%)`;
  };

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * (FRAME.xMax - FRAME.xMin);
    const y = FRAME.yMax - ((e.clientY - r.top) / r.height) * (FRAME.yMax - FRAME.yMin);
    const i = Math.min(FRAME.nx - 1, Math.max(0, Math.round(x / FRAME.dx)));
    const j = Math.min(FRAME.ny - 1, Math.max(0, Math.round(y / FRAME.dy)));
    setHover({ x: Math.round(x), y: Math.round(y), depth: structure.depth[j][i], thick: structure.thickness[j][i] });
  };

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: '100%', display: 'block', borderRadius: 8, background: '#0b1020', cursor: 'crosshair' }}
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
        role="img"
        aria-label="Top rezervuar dərinlik xəritəsi"
      >
        {structure.depth.map((row, j) =>
          row.map((d, i) => (
            <rect key={`${i}-${j}`} x={sx(i * FRAME.dx - FRAME.dx / 2)} y={sy(j * FRAME.dy + FRAME.dy / 2)} width={FRAME.dx * S + 0.3} height={FRAME.dy * S + 0.3} fill={color(d)} />
          )),
        )}
        {showContact &&
          structure.depth.map((row, j) =>
            row.map((d, i) =>
              d < structure.owc && structure.thickness[j][i] > 0 ? (
                <rect key={`hc-${i}-${j}`} x={sx(i * FRAME.dx - FRAME.dx / 2)} y={sy(j * FRAME.dy + FRAME.dy / 2)} width={FRAME.dx * S + 0.3} height={FRAME.dy * S + 0.3} fill="#FF6B2B" fillOpacity={0.35} />
              ) : null,
            ),
          )}
        {structure.faults.map((f) => (
          <g key={f.id}>
            <line x1={sx(f.x1)} y1={sy(f.y1)} x2={sx(f.x2)} y2={sy(f.y2)} stroke="#F0F4FF" strokeWidth={1.6} strokeDasharray="5 3" />
            <text x={sx(f.x1) + 4} y={sy(f.y1) - 4} fill="#F0F4FF" fontSize={11}>{f.name}</text>
          </g>
        ))}
        {wells.map((w) => (
          <g key={w.name}>
            <polyline points={w.survey.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ')} fill="none" stroke="#00D4FF" strokeWidth={1.8} />
            <circle cx={sx(w.x)} cy={sy(w.y)} r={3.4} fill="#080C18" stroke="#00D4FF" strokeWidth={1.6} />
            <text x={sx(w.x) + 6} y={sy(w.y) - 5} fill="#F0F4FF" fontSize={11} fontWeight={600}>{w.name}</text>
          </g>
        ))}
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, fontSize: 12, color: '#94A3B8', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span>{min.toFixed(0)} m</span>
          <div style={{ width: 120, height: 8, borderRadius: 4, background: `linear-gradient(90deg, ${color(min)}, ${color((min + max) / 2)}, ${color(max)})` }} />
          <span>{max.toFixed(0)} m (TVDSS)</span>
        </div>
        <div style={{ fontVariantNumeric: 'tabular-nums', minHeight: 16 }}>
          {hover
            ? `X ${hover.x} · Y ${hover.y} · dərinlik ${hover.depth.toFixed(0)} m · qalınlıq ${hover.thick.toFixed(0)} m`
            : 'Xəritənin üzərində gəz: koordinat və dərinlik görünəcək'}
        </div>
      </div>
    </div>
  );
}
