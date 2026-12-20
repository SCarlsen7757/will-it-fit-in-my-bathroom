const assert = require('node:assert/strict');
const createFitModel = require('../src/features/fit/model');
const room = require('./room');
const { checkFit, parseSize, room: { floorWidth, depth: flushDepth }, evaluate } = createFitModel(room);
const mirrored = createFitModel({ ...room, leftHeight: room.rightHeight, rightHeight: room.leftHeight });
for (const invalid of [{ floorWidth: 0 }, { leftHeight: -1 }, { rightHeight: 173 }, { depth: '46' }]) {
  assert.throws(() => createFitModel({ ...room, ...invalid }));
}
for (const [w,h,status] of [[55,138,'warn'],[55,139,'bad'],[80,120,'good'],
  [80,125,'bad'],[145,70,'bad'],[100,110,'bad'],[floorWidth,81,'warn']]) {
  for (const depth of [undefined,40,46,50]) {
    const fit = checkFit(w,h,depth);
    assert.deepEqual(mirrored.checkFit(w,h,depth), fit);
    assert.equal(fit.status,status);
    assert.equal(fit.offset,depth ? depth - flushDepth : null);
  }
}
assert.equal(checkFit(80,120).clearance.toFixed(2),'2.09');
assert.equal(checkFit(80,120).horizontal.toFixed(2),'3.29');
assert.equal(checkFit(55,136).status,'close');
assert.equal(checkFit(55,135.99).status,'good');
assert.equal(checkFit(144,70,50).status,'close');
assert.equal(checkFit(144,70).horizontal.toFixed(2),'0.57');
assert.equal(checkFit(55,138).horizontal,0);
for (const raw of ['','-1','0','1.2.3','bad','Infinity']) assert.equal(parseSize(raw),null);
for (const raw of ['80,5','80.5']) assert.equal(parseSize(raw),80.5);

assert.equal(evaluate('', '').mode, 'empty');
assert.equal(evaluate('bad', '120').mode, 'invalid');
assert.equal(evaluate('55', '').height, 138);
assert.equal(evaluate('', '138').width, 55);
assert.equal(evaluate('', '173').preview, null);
assert.equal(evaluate('145', '').preview, null);
assert.equal(evaluate('55', '137', 'bad').invalidDepth, true);
assert.equal(evaluate('55', '137', 'bad').status, 'close');
