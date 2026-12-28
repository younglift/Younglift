// Unit tests for the account sync logic (lib/data/personal.ts).
// Run: node --experimental-strip-types --test scripts/test-personal.mts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addAnonCart, emptyPersonal, isBlank, lineKey, merge3, normPersonal, normVariant, plan, planIsEmpty, type Personal } from '../lib/data/personal.ts';

const P = (x: Partial<Personal>): Personal => normPersonal({ ...emptyPersonal(), ...x });
const T = 1_800_000_000_000;

test('normPersonal cleans bad data', () => {
  const p = normPersonal({ follows: ['a', 'a', 3, '', 'x'.repeat(81)], saves: null, boards: [{ id: 'b', name: '', productIds: ['p'] }, { name: 'no id' }],
    bag: [{ productId: 'p', qty: 99 }, { productId: 'p', qty: 2 }, { productId: 'q', qty: 0, variant: { Size: 'M' } }], prefs: { onboarded: 'yes', notify: { replies: false } } });
  assert.deepEqual(p.follows, ['a']);
  assert.deepEqual(p.saves, []);
  assert.deepEqual(p.boards, [{ id: 'b', name: 'Board', productIds: ['p'] }]);
  assert.deepEqual(p.bag, [{ productId: 'p', qty: 10, variant: undefined }, { productId: 'q', qty: 1, variant: { Size: 'M' } }]);
  assert.equal(p.prefs.onboarded, false);
  assert.equal(p.prefs.notify.replies, false);
  assert.equal(p.prefs.notify.shipping, true);
});

test('variants: key order does not matter, empty = none', () => {
  assert.equal(lineKey({ productId: 'p', variant: { b: '1', a: '2' } }), lineKey({ productId: 'p', variant: { a: '2', b: '1' } }));
  assert.equal(lineKey({ productId: 'p', variant: {} }), lineKey({ productId: 'p' }));
  assert.equal(normVariant({}), undefined);
});

test('blank account', () => {
  assert.ok(isBlank(emptyPersonal()));
  assert.ok(!isBlank(P({ saves: ['x'] })));
});

test('merge: nothing changed here -> server wins', () => {
  const base = P({ saves: ['a'], follows: ['m1'] });
  const remote = P({ saves: ['b', 'a'], follows: ['m1', 'm2'], prefs: { ...emptyPersonal().prefs, onboarded: true } });
  assert.deepEqual(merge3(base, base, remote), remote);
});

test('merge: changes on both devices are combined', () => {
  const base = P({ saves: ['a', 'b'], follows: ['m1'] });
  const local = P({ saves: ['c', 'a'], follows: ['m1', 'm3'] });          // here: saved c, unsaved b, followed m3
  const remote = P({ saves: ['d', 'a', 'b'], follows: [] });              // other device: saved d, unfollowed m1
  const m = merge3(base, local, remote);
  assert.deepEqual(m.saves, ['c', 'd', 'a']);
  assert.deepEqual(m.follows, ['m3']);
});

test('merge: preferences per field', () => {
  const e = emptyPersonal().prefs;
  const base = P({ prefs: { ...e } });
  const local = P({ prefs: { ...e, hintsSeen: true } });
  const remote = P({ prefs: { ...e, onboarded: true, address: { ...e.address, fullName: 'Ona' } } });
  const m = merge3(base, local, remote);
  assert.equal(m.prefs.hintsSeen, true);
  assert.equal(m.prefs.onboarded, true);
  assert.equal(m.prefs.address.fullName, 'Ona');
});

test('merge: taste changed here wins, otherwise server', () => {
  const base = P({}); const local = P({ taste: { categories: ['jewelry'], styles: [], materials: [] } });
  const remote = P({ taste: { categories: ['ceramics'], styles: [], materials: [] } });
  assert.deepEqual(merge3(base, local, remote).taste.categories, ['jewelry']);
  assert.deepEqual(merge3(base, base, remote).taste.categories, ['ceramics']);
});

test('merge: boards (new, renamed, deleted, items)', () => {
  const base = P({ boards: [{ id: 'x', name: 'Rings', productIds: ['a'] }, { id: 'y', name: 'Gone', productIds: [] }] });
  const local = P({ boards: [{ id: 'x', name: 'My rings', productIds: ['b', 'a'] }, { id: 'z', name: 'New', productIds: ['c'] }] });
  const remote = P({ boards: [{ id: 'x', name: 'Rings', productIds: ['a', 'd'] }, { id: 'y', name: 'Gone', productIds: [] }, { id: 'w', name: 'Phone', productIds: [] }] });
  const m = merge3(base, local, remote);
  assert.deepEqual(m.boards, [
    { id: 'x', name: 'My rings', productIds: ['b', 'a', 'd'] },
    { id: 'w', name: 'Phone', productIds: [] },
    { id: 'z', name: 'New', productIds: ['c'] },
  ]);
});

test('merge: bag (qty here, removed here, added on both)', () => {
  const base = P({ bag: [{ productId: 'a', qty: 1 }, { productId: 'b', qty: 1 }] });
  const local = P({ bag: [{ productId: 'a', qty: 2 }, { productId: 'c', qty: 1, variant: { Size: 'M' } }] });
  const remote = P({ bag: [{ productId: 'a', qty: 1 }, { productId: 'b', qty: 3 }, { productId: 'e', qty: 1 }] });
  const m = merge3(base, local, remote);
  assert.deepEqual(m.bag.map((l) => [l.productId, l.qty]), [['a', 2], ['e', 1], ['c', 1]]);
});

test('merge: brand-new device with cached data and server data', () => {
  // ancestor = what this device had cached; the server moved on meanwhile
  const cached = P({ saves: ['a'] });
  const remote = P({ saves: ['b', 'a'] });
  assert.deepEqual(merge3(cached, cached, remote).saves, ['b', 'a']);
});

test('plan: no changes -> empty', () => {
  const p = P({ saves: ['a'], follows: ['m'], boards: [{ id: 'x', name: 'B', productIds: ['a'] }], bag: [{ productId: 'a', qty: 1 }] });
  assert.ok(planIsEmpty(plan(p, p, T)));
});

test('plan: adds, removes, keeps order with timestamps', () => {
  const server = P({ saves: ['a', 'b'], follows: ['m1', 'm2'] });
  const target = P({ saves: ['n2', 'n1', 'a'], follows: ['m2', 'm3'] });
  const p = plan(server, target, T);
  assert.deepEqual(p.followAdd, ['m3']); assert.deepEqual(p.followDel, ['m1']);
  assert.deepEqual(p.saveDel, ['b']);
  assert.deepEqual(p.saveAdd.map((x) => x.productId), ['n2', 'n1']);
  // newest first: n2 must get a later time than n1
  assert.ok(p.saveAdd[0].at > p.saveAdd[1].at);
  assert.equal(p.profile, undefined);
});

test('plan: profile only when taste or prefs change', () => {
  const s = P({}); const t = P({ prefs: { ...emptyPersonal().prefs, onboarded: true } });
  assert.ok(plan(s, t, T).profile);
  assert.equal(plan(s, s, T).profile, undefined);
});

test('plan: boards and items', () => {
  const server = P({ boards: [{ id: 'x', name: 'A', productIds: ['1', '2'] }, { id: 'y', name: 'Y', productIds: ['9'] }] });
  const target = P({ boards: [{ id: 'x', name: 'A2', productIds: ['3', '1'] }, { id: 'z', name: 'Z', productIds: ['5'] }] });
  const p = plan(server, target, T);
  assert.deepEqual(p.boardAdd.map((b) => b.id), ['z']);
  assert.deepEqual(p.boardRename, [{ id: 'x', name: 'A2' }]);
  assert.deepEqual(p.boardDel, ['y']);
  assert.deepEqual(p.itemAdd.map((i) => `${i.boardId}:${i.productId}`), ['x:3', 'z:5']);
  assert.deepEqual(p.itemDel, [{ boardId: 'x', productId: '2' }]);
});

test('plan: bag add / qty / delete with sizes', () => {
  const server = P({ bag: [{ productId: 'a', qty: 1 }, { productId: 'b', qty: 1, variant: { Size: 'S' } }] });
  const target = P({ bag: [{ productId: 'a', qty: 3 }, { productId: 'b', qty: 1, variant: { Size: 'M' } }] });
  const p = plan(server, target, T);
  assert.deepEqual(p.bagQty, [{ productId: 'a', variant: {}, qty: 3 }]);
  assert.deepEqual(p.bagAdd.map((x) => [x.productId, x.variant]), [['b', { Size: 'M' }]]);
  assert.deepEqual(p.bagDel, [{ productId: 'b', variant: { Size: 'S' } }]);
});

test('round trip: applying the plan to the server state gives the target', () => {
  // simulate a server that applies a plan, then compare
  const server = P({ saves: ['a', 'b'], follows: ['m'], boards: [{ id: 'x', name: 'X', productIds: ['a'] }], bag: [{ productId: 'a', qty: 1 }] });
  const target = P({ saves: ['c', 'a'], follows: ['m', 'n'], boards: [{ id: 'x', name: 'X', productIds: ['c', 'a'] }, { id: 'y', name: 'Y', productIds: [] }], bag: [{ productId: 'a', qty: 2 }, { productId: 'c', qty: 1 }] });
  const p = plan(server, target, T);
  const saves = new Map(server.saves.map((id, i) => [id, T - 1000 - i]));
  p.saveDel.forEach((id) => saves.delete(id)); p.saveAdd.forEach((x) => saves.set(x.productId, Date.parse(x.at)));
  const follows = new Set(server.follows); p.followDel.forEach((x) => follows.delete(x)); p.followAdd.forEach((x) => follows.add(x));
  assert.deepEqual([...saves.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]), target.saves);
  assert.deepEqual([...follows], target.follows);
});

test('profile photo is optional, bounded and merged separately from other settings', () => {
  const photo = 'data:image/jpeg;base64,/9j/AAAA';
  const base = emptyPersonal();
  const local = normPersonal({ prefs: { profilePhoto: photo } });
  const remote = normPersonal({ prefs: { onboarded: true } });
  const result = merge3(base, local, remote);
  assert.equal(result.prefs.profilePhoto, photo);
  assert.equal(result.prefs.onboarded, true);
  assert.equal(merge3(result, remote, result).prefs.profilePhoto, '');
  assert.ok(plan(result, remote).profile);
  for (const bad of [undefined, 'https://example.com/image.jpg', 'data:image/svg+xml,test', photo + 'A'.repeat(10000)]) {
    assert.equal(normPersonal({ prefs: { profilePhoto: bad } }).prefs.profilePhoto, '');
  }
});

test('addAnonCart: signed-out saves, boards and bag join the account without duplicates', () => {
  const account = P({ saves: ['a', 'b'], bag: [{ productId: 'x', qty: 1 }], boards: [{ id: 'b1', name: 'Gifts', productIds: ['a'] }] });
  const anon = P({ saves: ['c', 'a'], bag: [{ productId: 'x', qty: 3 }, { productId: 'y', qty: 1, variant: { Size: 'M' } }],
    boards: [{ id: 'z9', name: 'gifts ', productIds: ['c', 'a'] }, { id: 'z8', name: 'Rings', productIds: ['r'] }] });
  const m = addAnonCart(account, anon);
  assert.deepEqual(m.saves, ['c', 'a', 'b']);
  assert.deepEqual(m.bag, [{ productId: 'x', qty: 1, variant: undefined }, { productId: 'y', qty: 1, variant: { Size: 'M' } }]);
  assert.deepEqual(m.boards, [{ id: 'b1', name: 'Gifts', productIds: ['c', 'a'] }, { id: 'z8', name: 'Rings', productIds: ['r'] }]);
  assert.deepEqual(addAnonCart(account, P({})), account);
});
