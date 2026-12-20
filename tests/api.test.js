const assert = require('node:assert/strict');
const apiFiles = require('../scripts/api');
const createFitModel = require('../src/features/fit/model');
const room = require('./room');

const model = createFitModel(room);
const files = new Map(apiFiles(room));
assert.equal(files.size, 50451);
const guide = files.get('index.json');
assert.deepEqual(guide.dimensions, { width: [1, 200], height: [1, 250] });
for (const route of guide.routes) assert.ok(files.has(route.example));

for (let w = 1; w <= 200; w++) {
  const { maxHeight } = files.get(`width/${w}.json`);
  for (let h = 1; h <= 250; h++) {
    const result = files.get(`fit/${w}/${h}.json`);
    const expected = model.evaluate(String(w), String(h));
    assert.equal(result.status, expected.status);
    assert.equal(result.fits, expected.status !== 'bad');
    assert.equal(result.maxHeight, maxHeight);
    assert.equal(result.fits, h <= maxHeight);
    assert.equal(result.fits, w <= files.get(`height/${h}.json`).maxWidth);
    assert.equal(result.roomDepth, room.depth);
  }
}
assert.deepEqual(files.get('fit/55/135.json'), {
  unit: 'cm', width: 55, height: 135, roomDepth: 46,
  fits: true, status: 'good', maxHeight: 138, clearance: 3
});
assert.equal(files.get('fit/55/136.json').status, 'close');
assert.equal(files.get('fit/55/138.json').status, 'warn');
assert.equal(files.get('fit/55/139.json').clearance, -1);
assert.equal(files.get('fit/145/70.json').clearance, null);
assert.equal(files.get('width/80.json').maxHeight, 122.09);
assert.equal(files.get('height/135.json').maxWidth, 59.71);
assert.equal(files.get('height/173.json').maxWidth, 0);
assert.equal(files.has('fit/55/251.json'), false);

const changed = apiFiles({ leftHeight: 110, rightHeight: 210, floorWidth: 200, depth: 60 });
for (const [file, result] of changed) {
  if (file === 'fit/1/200.json') {
    assert.equal(result.roomDepth, 60);
    assert.equal(result.maxHeight, 209.5);
    assert.equal(result.fits, true);
    break;
  }
}
