import { FRAME, makeRng } from './core';

export type WellSetId = 'vertical-3' | 'deviated-4' | 'horizontal-2' | 'mixed-6' | 'dense-9';
export type WellKind = 'Şaquli' | 'Əyri' | 'Horizontal';

export interface SurveyPoint {
  md: number;
  tvdss: number;
  x: number;
  y: number;
  incl: number;
}

export interface Well {
  name: string;
  kind: WellKind;
  x: number; // surface location
  y: number;
  td: number; // total depth, MD (m)
  survey: SurveyPoint[];
  maxIncl: number;
}

interface Plan {
  name: string;
  x: number;
  y: number;
  azi?: number; // degrees from north, clockwise
  kop?: number;
  build?: number; // deg / 30 m
  maxIncl?: number;
  td: number;
}

const STEP = 25;

function buildWell(p: Plan): Well {
  const { azi = 0, kop = 0, build = 0, maxIncl = 0 } = p;
  const a = (azi * Math.PI) / 180;
  let md = 0, tvd = 0, x = p.x, y = p.y, incl = 0;
  const survey: SurveyPoint[] = [{ md: 0, tvdss: -FRAME.kb, x, y, incl: 0 }];
  while (md < p.td) {
    const next = md >= kop && maxIncl > 0 ? Math.min(maxIncl, incl + (build * STEP) / 30) : incl;
    const avg = (((incl + next) / 2) * Math.PI) / 180;
    tvd += STEP * Math.cos(avg);
    const h = STEP * Math.sin(avg);
    x += h * Math.sin(a);
    y += h * Math.cos(a);
    incl = next;
    md += STEP;
    survey.push({ md, tvdss: Math.round((tvd - FRAME.kb) * 10) / 10, x: Math.round(x), y: Math.round(y), incl: Math.round(incl * 10) / 10 });
  }
  const kind: WellKind = maxIncl === 0 ? 'Şaquli' : maxIncl >= 80 ? 'Horizontal' : 'Əyri';
  return { name: p.name, kind, x: p.x, y: p.y, td: p.td, survey, maxIncl };
}

export function generateWells(id: WellSetId): Well[] {
  let plans: Plan[] = [];
  switch (id) {
    case 'vertical-3':
      plans = [
        { name: 'V-1', x: 2500, y: 2000, td: 2600 },
        { name: 'V-2', x: 1700, y: 1500, td: 2600 },
        { name: 'V-3', x: 3300, y: 2600, td: 2600 },
      ];
      break;
    case 'deviated-4':
      plans = [
        { name: 'D-1', x: 800, y: 800, azi: 45, kop: 400, build: 3, maxIncl: 35, td: 3200 },
        { name: 'D-2', x: 800, y: 3200, azi: 135, kop: 400, build: 3, maxIncl: 35, td: 3200 },
        { name: 'D-3', x: 4200, y: 800, azi: 315, kop: 400, build: 3, maxIncl: 35, td: 3200 },
        { name: 'D-4', x: 4200, y: 3200, azi: 225, kop: 400, build: 3, maxIncl: 35, td: 3200 },
      ];
      break;
    case 'horizontal-2':
      plans = [
        { name: 'H-1', x: 1500, y: 2000, azi: 90, kop: 1960, build: 8, maxIncl: 90, td: 3300 },
        { name: 'H-2', x: 3500, y: 2000, azi: 270, kop: 1960, build: 8, maxIncl: 90, td: 3300 },
      ];
      break;
    case 'mixed-6':
      plans = [
        { name: 'V-1', x: 2500, y: 2000, td: 2600 },
        { name: 'V-2', x: 3200, y: 1400, td: 2600 },
        { name: 'D-1', x: 1000, y: 1000, azi: 45, kop: 400, build: 3, maxIncl: 35, td: 3200 },
        { name: 'D-2', x: 4000, y: 3000, azi: 225, kop: 400, build: 3, maxIncl: 35, td: 3200 },
        { name: 'H-1', x: 1500, y: 2800, azi: 90, kop: 1960, build: 8, maxIncl: 90, td: 3300 },
        { name: 'EXP-1', x: 4400, y: 3500, td: 2700 },
      ];
      break;
    case 'dense-9': {
      const r = makeRng(909);
      let n = 1;
      for (const y of [1000, 2000, 3000]) {
        for (const x of [1500, 2500, 3500]) {
          plans.push({ name: `W-${n++}`, x: Math.round(x + (r() - 0.5) * 160), y: Math.round(y + (r() - 0.5) * 160), td: 2700 });
        }
      }
      break;
    }
  }
  return plans.map(buildWell);
}
