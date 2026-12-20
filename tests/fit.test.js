import assert from 'node:assert/strict';
import { test } from 'vitest';
import { createFitModel } from '../src/features/fit/model';
import room from './room';

const { checkFit, parseSize, room: { floorWidth, depth: flushDepth }, evaluate } = createFitModel(room);
const mirrored = createFitModel({ ...room, leftHeight: room.rightHeight, rightHeight: room.leftHeight });
const toilet = { name: 'Toilet', wall: 'right', width: 71, fromBack: 60 };
const bathroom = createFitModel({ ...room, obstacles: [toilet] });

test('room dimensions', () => {
  for (const invalid of [{ floorWidth: 0 }, { leftHeight: -1 }, { rightHeight: 173 }, { depth: '46' }]) {
    assert.throws(() => createFitModel({ ...room, ...invalid }));
  }
});

test('sloped ceiling and mirrored rooms', () => {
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
});

test('decimal input', () => {
  for (const raw of ['','-1','0','1.2.3','bad','Infinity']) assert.equal(parseSize(raw),null);
  for (const raw of ['80,5','80.5']) assert.equal(parseSize(raw),80.5);
});

test('partial and invalid dimensions', () => {
  assert.equal(evaluate('', '').mode, 'empty');
  assert.equal(evaluate('bad', '120').mode, 'invalid');
  assert.equal(evaluate('55', '').height, 138);
  assert.equal(evaluate('', '138').width, 55);
  assert.equal(evaluate('', '173').preview, null);
  assert.equal(evaluate('145', '').preview, null);
  assert.equal(evaluate('55', '137', 'bad').invalidDepth, true);
  assert.equal(evaluate('55', '137', 'bad').status, 'close');
});

test('fixture heights', () => {
  for (const height of [0, -1, '80', Infinity, null]) {
    assert.throws(() => createFitModel({ ...room, obstacles: [{ ...toilet, height }] }), /height/);
  }
});

test('fixture depth and side clearance', () => {
  const freeWidth = floorWidth - toilet.width;
  for (const [depth, status] of [[undefined, 'good'], [58, 'close'], [60, 'warn'], [61, 'bad']]) {
    assert.equal(bathroom.checkFit(80, 100, depth).status, status);
  }
  assert.equal(bathroom.checkFit(freeWidth, 100, 61).status, 'warn');
  assert.equal(bathroom.checkFit(freeWidth - 1, 100, 61).status, 'close');
  assert.equal(bathroom.evaluate('', '70', '60').width, floorWidth);
  assert.equal(bathroom.evaluate('', '70', '61').width, freeWidth);
  assert.equal(bathroom.evaluate('', '138', '61').width, 55);
  assert.equal(bathroom.evaluate('80', '', '61').preview, null);
  assert.equal(bathroom.evaluate('80', '', '60').height, evaluate('80', '').height);
});

test('multiple fixtures on either wall', () => {
  const basin = { name: 'Basin', wall: 'left', offset: 50, width: 10, fromBack: 40 };
  const multiple = createFitModel({ ...room, obstacles: [toilet, basin] });
  assert.equal(multiple.evaluate('', '70', '61').width, 50);
  assert.equal(multiple.evaluate('', '70').width, 50);
  const reversed = createFitModel({ ...room, leftHeight: 81, rightHeight: 173, obstacles: [basin, toilet] });
  assert.equal(reversed.evaluate('', '70', '61').preview, null);
  assert.equal(reversed.evaluate('', '70').width, floorWidth - 60);
});

test('invalid obstacles', () => {
  for (const obstacles of [null, [null], ...[{ width: 0 }, { offset: 80 }, { fromBack: -1 },
    { wall: 'front' }, { name: '' }].map(change => [{ ...toilet, ...change }])]) {
    assert.throws(() => createFitModel({ ...room, obstacles }), /obstacle/i);
  }
});

test('the skylight above the toilet does not raise the closet ceiling', () => {
  const model = createFitModel({ ...room, obstacles: [{ ...toilet, height: 82 }] });
  assert.equal(model.room.obstacles[0].height, 82);
  assert.equal(model.checkFit(floorWidth, 81, 46).status, 'warn');
  assert.equal(model.checkFit(floorWidth, 82, 46).status, 'bad');
});
