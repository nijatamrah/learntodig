import { FRAME, Fault, clamp, faultSide, makeNoise } from './core';

export type StructureId =
  | 'anticline'
  | 'faulted-anticline'
  | 'monocline'
  | 'graben'
  | 'stratigraphic';

export interface StructureModel {
  id: StructureId;
  /** Top reservoir depth, TVDSS (m), indexed [row j][col i] */
  depth: number[][];
  /** Gross reservoir thickness (m), same indexing */
  thickness: number[][];
  faults: Fault[];
  owc: number;
  stats: {
    crest: number;
    maxDepth: number;
    hcAreaKm2: number;
    grvMm3: number; // gross rock volume above contact, million m³
    closedTrap: boolean; // false if hydrocarbon area touches the frame edge
    hcCells: number;
  };
}

const gauss = (x: number, y: number, cx: number, cy: number, sx: number, sy: number) =>
  Math.exp(-(((x - cx) ** 2) / (2 * sx ** 2) + ((y - cy) ** 2) / (2 * sy ** 2)));

export function generateStructure(id: StructureId): StructureModel {
  const noise = makeNoise(
    { anticline: 11, 'faulted-anticline': 22, monocline: 33, graben: 44, stratigraphic: 55 }[id],
    6,
  );
  let faults: Fault[] = [];
  let owc = 2330;
  let thick: (x: number, y: number) => number = () => 40;
  let z: (x: number, y: number) => number;

  switch (id) {
    case 'anticline':
      z = (x, y) => 2450 - 330 * gauss(x, y, 2500, 2000, 1100, 900);
      break;
    case 'faulted-anticline': {
      const f: Fault = { id: 'F1', name: 'F1', x1: 2700, y1: 200, x2: 2850, y2: 3800, throwM: 70, sealing: true };
      faults = [f];
      z = (x, y) => 2450 - 300 * gauss(x, y, 2300, 2000, 1100, 900) + (faultSide(f, x, y) < 0 ? f.throwM : 0);
      break;
    }
    case 'monocline':
      owc = 2250;
      z = (x, y) => 1950 + x * 0.11 + y * 0.01;
      break;
    case 'graben': {
      const f1: Fault = { id: 'F1', name: 'F1', x1: 1800, y1: 100, x2: 1900, y2: 3900, throwM: 110, sealing: true };
      const f2: Fault = { id: 'F2', name: 'F2', x1: 3200, y1: 100, x2: 3100, y2: 3900, throwM: 110, sealing: true };
      faults = [f1, f2];
      z = (x, y) => {
        const inside = faultSide(f1, x, y) < 0 && faultSide(f2, x, y) > 0;
        return 2450 - 300 * gauss(x, y, 2500, 2000, 1100, 900) + (inside ? 110 : 0);
      };
      break;
    }
    case 'stratigraphic':
      owc = 2200;
      z = (x, y) => 2000 + (5000 - x) * 0.09 + 160 * ((y - 2000) / 2000) ** 2;
      thick = (x) => 45 * clamp((4300 - x) / 800, 0, 1);
      break;
  }

  const depth: number[][] = [];
  const thickness: number[][] = [];
  for (let j = 0; j < FRAME.ny; j++) {
    const row: number[] = [];
    const trow: number[] = [];
    for (let i = 0; i < FRAME.nx; i++) {
      const x = i * FRAME.dx;
      const y = j * FRAME.dy;
      row.push(Math.round((z(x, y) + noise(x, y)) * 10) / 10);
      trow.push(Math.round(thick(x, y) * 10) / 10);
    }
    depth.push(row);
    thickness.push(trow);
  }

  let crest = Infinity;
  let maxDepth = -Infinity;
  let hcCells = 0;
  let grv = 0;
  let closedTrap = true;
  for (let j = 0; j < FRAME.ny; j++) {
    for (let i = 0; i < FRAME.nx; i++) {
      const d = depth[j][i];
      crest = Math.min(crest, d);
      maxDepth = Math.max(maxDepth, d);
      if (d < owc && thickness[j][i] > 0) {
        hcCells++;
        grv += Math.min(thickness[j][i], owc - d) * FRAME.dx * FRAME.dy;
        if (i === 0 || j === 0 || i === FRAME.nx - 1 || j === FRAME.ny - 1) closedTrap = false;
      }
    }
  }

  return {
    id,
    depth,
    thickness,
    faults,
    owc,
    stats: {
      crest: Math.round(crest),
      maxDepth: Math.round(maxDepth),
      hcAreaKm2: Math.round((hcCells * FRAME.dx * FRAME.dy) / 1e4) / 100,
      grvMm3: Math.round(grv / 1e4) / 100,
      closedTrap,
      hcCells,
    },
  };
}

/** Nearest-node lookup of top-reservoir depth (TVDSS) at (x, y). */
export function depthAt(s: StructureModel, x: number, y: number) {
  const i = clamp(Math.round(x / FRAME.dx), 0, FRAME.nx - 1);
  const j = clamp(Math.round(y / FRAME.dy), 0, FRAME.ny - 1);
  return { depth: s.depth[j][i], thickness: s.thickness[j][i] };
}
