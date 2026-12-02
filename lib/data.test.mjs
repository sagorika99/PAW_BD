import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceKm } from './data.js';

test('distanceKm is zero for the same point', () => {
  assert.equal(distanceKm([23.8, 90.4], [23.8, 90.4]), 0);
});

test('distanceKm Dhaka to Chattogram is about 215 km', () => {
  const d = distanceKm([23.8103, 90.4125], [22.3569, 91.7832]);
  assert.ok(d > 205 && d < 225, `got ${d}`);
});
