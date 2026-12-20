import { createFitModel } from '../src/features/fit/model.ts';

const maxWidth = 200;
const maxHeight = 250;
const statuses = { good: 'fits', close: 'close fit', warn: 'exact fit', bad: 'does not fit' };

// Match the form's rounding so a published maximum can be entered back into it.
const maximum = value => Math.floor(value * 100 + 1e-9) / 100;

export function* apiFiles(config) {
  const { evaluate, checkFit, room } = createFitModel(config);
  const common = { unit: 'cm', roomDepth: room.depth };
  yield ['index.json', {
    ...common,
    method: 'GET',
    pathsRelativeTo: './index.json',
    dimensions: { width: [1, maxWidth], height: [1, maxHeight] },
    inputs: 'Inclusive ranges in whole centimetres. Use integers without leading zeros. Do not round decimal inputs.',
    routes: [
      { path: 'fit/{width}/{height}.json', example: 'fit/55/135.json', returns: 'fits, status, maxHeight and vertical clearance' },
      { path: 'width/{width}.json', example: 'width/55.json', returns: 'maxHeight' },
      { path: 'height/{height}.json', example: 'height/135.json', returns: 'maxWidth' }
    ],
    statuses,
    limits: 'Maxima are rounded down to hundredths. Zero means no size of at least 0.01 cm is available. Clearance is null beyond the floor width.',
    depth: 'All results include floor obstacles at roomDepth. Use the web form for other depths. Clearance measures vertical space only.',
    errors: 'HTTP 404 means no result, never a negative verdict.'
  }];

  for (let w = 1; w <= maxWidth; w++) {
    const heightLimit = maximum(evaluate(String(w), '').height);
    const widthResult = { ...common, width: w, maxHeight: heightLimit };
    yield [`width/${w}.json`, widthResult];
    for (let h = 1; h <= maxHeight; h++) {
      const { status, spare, clearance } = checkFit(w, h);
      yield [`fit/${w}/${h}.json`, {
        ...widthResult, height: h, fits: status !== 'bad', status,
        clearance: spare < 0 ? null : Number(clearance.toFixed(2))
      }];
    }
  }
  for (let h = 1; h <= maxHeight; h++) {
    yield [`height/${h}.json`, {
      ...common, height: h, maxWidth: maximum(evaluate('', String(h)).width)
    }];
  }
}
