function createFitModel(config) {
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
    const { name, wall, offset = 0, width, fromBack } = item ?? {};
    if (typeof name !== 'string' || !name.trim() || !['left', 'right'].includes(wall)
      || ![offset, width, fromBack].every(Number.isFinite)
      || offset < 0 || width <= 0 || offset + width > floorWidth || fromBack < 0) {
      throw new Error(`Obstacle ${index + 1} needs a name, left or right wall, positive width within the room and non-negative offset and fromBack distances.`);
    }
    const opposite = floorWidth - (offset + width);
    const x = wall === 'left' ? offset : opposite;
    const distance = wall === (alignRight ? 'right' : 'left') ? offset : opposite;
    return Object.freeze({ name, x, width, fromBack, distance });
  });
  const room = Object.freeze({ left, right, floorWidth, depth, high, low, alignRight,
    obstacles: Object.freeze(fixtures) });
  const drop = high - low;
  const closeThreshold = 2;
  const epsilon = 1e-10;

  function parseSize(raw) {
    const value = raw.trim().replace(',', '.');
    if (!/^(?:\d+\.?\d*|\.\d+)$/.test(value)) return null;
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  function maxWidth(height) {
    return Math.max(0, Math.min(floorWidth, (high - height) * floorWidth / drop));
  }

  function maxHeight(width) {
    return high - width * drop / floorWidth;
  }

  function availableWidth(closetDepth) {
    return fixtures.reduce((available, obstacle) =>
      normalize(closetDepth - obstacle.fromBack) > 0
        ? Math.min(available, obstacle.distance) : available, floorWidth);
  }

  function checkFit(width, height, depth) {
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
      return { side, front, gap: Math.max(side, front) };
    });
    const margin = Math.min(horizontal, clearance, ...gaps.map(g => g.gap));
    const status = margin < 0 ? 'bad' : margin === 0 ? 'warn'
      : isClose(margin) ? 'close' : 'good';
    return { status, spare, limit, clearance, horizontal, gaps,
      offset: depth == null ? null : depth - room.depth };
  }

  function normalize(value) {
    return Math.abs(value) <= epsilon ? 0 : value;
  }

  function isClose(gap) {
    return gap <= closeThreshold + epsilon;
  }

  function evaluate(rawWidth, rawHeight, rawDepth = '') {
    const width = parseSize(rawWidth);
    const height = parseSize(rawHeight);
    const depth = parseSize(rawDepth);
    if ((!width && rawWidth.trim()) || (!height && rawHeight.trim())) {
      return { mode: 'invalid' };
    }
    if (!width && !height) return { mode: 'empty' };

    const mode = !width ? 'maxWidth' : !height ? 'maxHeight' : 'fit';
    const available = availableWidth(depth ?? room.depth);
    const w = width ?? Math.min(maxWidth(height), available);
    const h = height ?? (normalize(available - width) >= 0 ? maxHeight(width) : 0);
    const fit = checkFit(w, h, depth);
    return {
      mode, width: w, height: h, ...fit,
      invalidDepth: !depth && Boolean(rawDepth.trim()),
      preview: w && h ? { width: w, height: h, status: fit.status } : null
    };
  }

  return { room, evaluate, isClose, checkFit, parseSize };
}

if (typeof module !== 'undefined') module.exports = createFitModel;
