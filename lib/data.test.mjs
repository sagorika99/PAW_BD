import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, KIND_COLOR, addMessage, distanceKm, fromYesNo, groupByPost, healthKeys, isActive, postPhotos, toYesNo } from './data.js';

test('groupByPost groups reports per post, most-reported first, skipping deleted posts', () => {
  const a = { id: 'a', title: 'A' };
  const b = { id: 'b', title: 'B' };
  const rows = [
    { id: 1, post_id: 'a', post: a },
    { id: 2, post_id: 'b', post: b },
    { id: 3, post_id: 'b', post: b },
    { id: 4, post_id: 'gone', post: null },
  ];
  const groups = groupByPost(rows);
  assert.deepEqual(groups.map((g) => [g.post.id, g.reports.length]), [['b', 2], ['a', 1]]);
});

test('postPhotos falls back to the single photo_url for older posts', () => {
  assert.deepEqual(postPhotos({ photo_urls: ['x', 'y'], photo_url: 'x' }), ['x', 'y']);
  assert.deepEqual(postPhotos({ photo_urls: [], photo_url: 'z' }), ['z']);
  assert.deepEqual(postPhotos({ photo_url: null }), []);
});

test('distanceKm is zero for the same point', () => {
  assert.equal(distanceKm([23.8, 90.4], [23.8, 90.4]), 0);
});

test('distanceKm Dhaka to Chattogram is about 215 km', () => {
  const d = distanceKm([23.8103, 90.4125], [22.3569, 91.7832]);
  assert.ok(d > 205 && d < 225, `got ${d}`);
});

test('addMessage appends new messages and ignores duplicates', () => {
  const list = [{ id: 1 }];
  assert.deepEqual(addMessage(list, { id: 2 }), [{ id: 1 }, { id: 2 }]);
  assert.equal(addMessage(list, { id: 1 }), list);
});

test('isActive is true only for posts still looking for help', () => {
  assert.equal(isActive({ status: 'open' }), true);
  assert.equal(isActive({ status: 'someone_helping' }), true);
  assert.equal(isActive({ status: 'closed' }), false);
  assert.equal(isActive({ status: 'found_home' }), false);
});

test('every post kind has a map colour', () => {
  for (const k of KINDS) assert.match(KIND_COLOR[k] ?? '', /^#[0-9a-f]{6}$/i, k);
});

test('toYesNo and fromYesNo round-trip, with empty meaning not sure', () => {
  for (const b of [true, false, null]) assert.equal(fromYesNo(toYesNo(b)), b);
  assert.equal(toYesNo(undefined), '');
});

test('healthKeys lists only the facts a post states', () => {
  assert.deepEqual(healthKeys({ vaccinated: true, neutered: false }), ['vaccinated', 'notNeutered']);
  assert.deepEqual(healthKeys({ vaccinated: null }), []);
});
