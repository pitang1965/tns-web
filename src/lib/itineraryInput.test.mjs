// .mjs にしているのは、.ts から './x.ts' を import すると tsc が拒否するため（allowImportingTsExtensions 未設定）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearEmptyLocations } from './itineraryInput.ts';

const plans = (location) => [
  { notes: '', activities: [{ title: 'a', place: { name: 'p', location } }] },
];

test('clearEmptyLocations: 緯度・経度とも null なら location を null にする', () => {
  const out = clearEmptyLocations(plans({ latitude: null, longitude: null }));
  assert.equal(out[0].activities[0].place.location, null);
});

test('clearEmptyLocations: 片方だけ null なら元のまま', () => {
  const loc = { latitude: 35, longitude: null };
  const out = clearEmptyLocations(plans(loc));
  assert.equal(out[0].activities[0].place.location, loc);
});

test('clearEmptyLocations: 入力を書き換えない', () => {
  const input = plans({ latitude: null, longitude: null });
  clearEmptyLocations(input);
  assert.deepEqual(input[0].activities[0].place.location, { latitude: null, longitude: null });
});
