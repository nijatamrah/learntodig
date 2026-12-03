import { StructureModel, depthAt } from './structure';
import { Well } from './wells';

export interface TopHit {
  well: string;
  hit: boolean;
  md?: number;
  x?: number;
  y?: number;
  topTvdss?: number;
  zone?: 'Neft zonası' | 'Su zonası' | 'Rezervuar yoxdur';
}

/** Where (if anywhere) a well trajectory crosses the top-reservoir surface. */
export function intersectTop(s: StructureModel, w: Well): TopHit {
  for (const p of w.survey) {
    const { depth, thickness } = depthAt(s, p.x, p.y);
    if (p.tvdss >= depth) {
      if (thickness <= 0) return { well: w.name, hit: true, md: p.md, x: p.x, y: p.y, topTvdss: depth, zone: 'Rezervuar yoxdur' };
      return {
        well: w.name,
        hit: true,
        md: p.md,
        x: p.x,
        y: p.y,
        topTvdss: Math.round(depth),
        zone: depth < s.owc ? 'Neft zonası' : 'Su zonası',
      };
    }
  }
  return { well: w.name, hit: false };
}
