// The arithmetic behind tools/bot/bench.mjs. No games are played.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, digest, flipTest, pack, signTest } from '../tools/bot/stats.mjs';

const game = (result, ships) => ({
  result, ticks: 9000,
  events: ['10 story beat=intro', '3600 level:SAIGON:area beat=toSaigon', '3700 FELL atlas in SAIGON x10 (health) by ', ...(ships ? ['7200 overworld beat=ships', ...Array(ships).fill('7300 FELL alan in THE SHIP x9 (health) by ')] : [])],
  diary: { places: [{ at: 3600, lost: 5 }, { at: 7300, lost: 3 }] },
});

test('a game comes to who fell, health lost and time, by part of the story', () => {
  assert.deepEqual(digest(game('ENDING', 2)), { result: 'finished', parts: { 'Regan camp': [0, 0, 3600], Saigon: [1, 5, 3600], 'The ships': [2, 3, 1800] } });
  assert.deepEqual(digest({ result: 'stuck', ticks: 5, events: [] }), { result: 'stuck', parts: {} });
});

test('two batches are compared seed by seed, and only a real difference is unlikely to be luck', () => {
  const batch = (f) => pack(Object.fromEntries(Array.from({ length: 20 }, (_, i) => [1001 + i, digest(f(i))])));
  const was = batch(() => game('ENDING', 3)), now = batch((i) => game(i < 12 ? 'gameover' : 'ENDING', i ? 1 : 0));
  assert.equal(was.results, 'f'.repeat(20));
  assert.equal(now.parts['The ships'].falls[0], null); // that one never got there
  const c = compare(was, now), same = compare(was, was);
  assert.deepEqual([c.finished.up, c.finished.down], [0, 12]);
  assert.ok(c.finished.luck < 0.001 && c.parts['The ships'].falls.luck < 0.001);
  assert.deepEqual([c.parts['The ships'].falls.games, c.parts['The ships'].falls.was, c.parts['The ships'].falls.now], [19, 3, 1]);
  assert.equal(c.parts.Saigon.falls.luck, 1);
  assert.equal(same.finished.luck, 1);
  assert.ok(Math.abs(signTest(4, 14) - 0.0309) < 0.0005);
  assert.ok(flipTest([1, -1, 1, -1, 2, -2]) > 0.5);
});
