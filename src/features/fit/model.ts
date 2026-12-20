import type { FixtureType } from '../front-view/catalog';

export interface Obstacle {
  name: string;
  type?: FixtureType;
  wall: 'left' | 'right';
  offset?: number;
  width: number;
  height?: number;
  fromBack: number;
  color?: string;
  showHitbox?: boolean;
}

export interface RoomConfig {
  leftHeight: number;
  rightHeight: number;
  floorWidth: number;
  depth: number;
  obstacles?: Obstacle[];
}

export type FitModel = ReturnType<typeof createFitModel>;
export type FitState = ReturnType<FitModel['evaluate']>;
export type FitResult = Extract<FitState, { width: number }>;
export type RenderPreview = (closet?: FitResult['preview'], gaps?: FitResult['gaps']) => void;

export function createFitModel(config: RoomConfig) {
  const { leftHeight: left, rightHeight: right, floorWidth, depth } = config ?? {};
  if (![left, right, floorWidth, depth].every(n => Number.isFinite(n) && n > 0)) {
    throw new Error('Use positive numbers for both wall heights, floor width and depth.');
  }
  if (left === right) throw new Error('Use different wall heights for a sloping ceiling.');
  const high = Math.max(left, right);
  const low = Math.min(left, right);
  const alignRight = right > left;
  const { obstacles = [] } = config;
  if (!Array.isArray(obstacles)) throw new Error('Use an array for obstacles.');
  const fixtures = obstacles.map((item, index) => {
    const { name, type, wall, offset = 0, width, height, fromBack } = item ?? {};
    if (height !== undefined && (!Number.isFinite(height) || height <= 0)) {
      throw new Error(`Obstacle ${index + 1} needs a positive height in cm.`);
    }
    if (typeof name !== 'string' || !name.trim() || !['left', 'right'].includes(wall)
      || ![offset, width, fromBack].every(Number.isFinite)
      || offset < 0 || width <= 0 || offset + width > floorWidth || fromBack < 0) {
      throw new Error(`Obstacle ${index + 1} needs a name, left or right wall, positive width within the room and non-negative offset and fromBack distances.`);
    }
    const opposite = floorWidth - (offset + width);
    const x = wall === 'left' ? offset : opposite;
    const distance = wall === (alignRight ? 'right' : 'left') ? offset : opposite;
    return Object.freeze({ name, type, wall, offset, x, width, height, fromBack, distance, color: item.color,
      showHitbox: item.showHitbox === true });
  });
  const room = Object.freeze({ left, right, floorWidth, depth, high, low, alignRight,
    obstacles: Object.freeze(fixtures) });
  const drop = high - low;
  const closeThreshold = 2;
  const epsilon = 1e-10;

  function parseSize(raw: string) {
    const value = raw.trim().replace(',', '.');
    if (!/^(?:\d+\.?\d*|\.\d+)$/.test(value)) return null;
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  function maxWidth(height: number) {
    return Math.max(0, Math.min(floorWidth, (high - height) * floorWidth / drop));
  }

  function maxHeight(width: number) {
    return high - width * drop / floorWidth;
  }

  function availableWidth(closetDepth: number) {
    return fixtures.reduce((available, obstacle) =>
      normalize(closetDepth - obstacle.fromBack) > 0
        ? Math.min(available, obstacle.distance) : available, floorWidth);
  }

  function checkFit(width: number, height: number, depth?: number | null) {
    const limit = maxHeight(width);
    const spare = normalize(floorWidth - width);
    const clearance = normalize(limit - height);
    // Extra width at the current height, capped by the shorter wall.
    const horizontal = Math.min(spare, clearance * floorWidth / drop);
    const closetDepth = depth ?? room.depth;
    const gaps = fixtures.map(({ distance, fromBack }) => {
      const side = normalize(distance - width);
      const front = normalize(fromBack - closetDepth);
      // The closet only intersects the obstacle when both axes overlap.
      const gap = Math.max(side, front);
      return { side, front, gap, close: gap >= 0 && isClose(gap) };
    });
    const margin = Math.min(horizontal, clearance, ...gaps.map(g => g.gap));
    const status: 'bad' | 'warn' | 'close' | 'good' = margin < 0 ? 'bad' : margin === 0 ? 'warn'
      : isClose(margin) ? 'close' : 'good';
    return { status, spare, limit, clearance, horizontal, gaps,
      offset: depth == null ? null : depth - room.depth };
  }

  function normalize(value: number) {
    return Math.abs(value) <= epsilon ? 0 : value;
  }

  function isClose(gap: number) {
    return gap <= closeThreshold + epsilon;
  }

  function evaluate(rawWidth: string, rawHeight: string, rawDepth = '') {
    const width = parseSize(rawWidth);
    const height = parseSize(rawHeight);
    const depth = parseSize(rawDepth);
    if ((!width && rawWidth.trim()) || (!height && rawHeight.trim())) {
      return { mode: 'invalid' } as const;
    }
    if (!width && !height) return { mode: 'empty' } as const;

    const mode: 'maxWidth' | 'maxHeight' | 'fit' = !width ? 'maxWidth' : !height ? 'maxHeight' : 'fit';
    const available = availableWidth(depth ?? room.depth);
    const w = width ?? Math.min(maxWidth(height!), available);
    const h = height ?? (normalize(available - w) >= 0 ? maxHeight(w) : 0);
    const fit = checkFit(w, h, depth);
    return {
      mode, width: w, height: h, ...fit,
      invalidDepth: !depth && Boolean(rawDepth.trim()),
      preview: w && h ? {
        width: w, height: h, status: fit.status,
        nearCeiling: fit.clearance >= 0 && (isClose(fit.clearance) || (h > low && isClose(fit.horizontal))),
        nearWall: fit.spare >= 0 && isClose(fit.spare)
      } : null
    };
  }

  // Whole-centimetre verdicts can change when a fixture becomes close,
  // touches the closet, or starts blocking it.
  function depthBreakpoints() {
    const starts = new Set([1]);
    for (const { fromBack } of fixtures) {
      starts.add(Math.ceil(fromBack - closeThreshold - epsilon));
      starts.add(Math.ceil(fromBack - epsilon));
      starts.add(Math.floor(fromBack + epsilon) + 1);
    }
    return [...starts].filter(d => d > 0).sort((a, b) => a - b);
  }

  return { room, evaluate, isClose, checkFit, parseSize, depthBreakpoints };
}
