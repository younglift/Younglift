const assert = require('node:assert/strict');
const t = require(process.argv[2] + "/templates.js");
const evil = '<script>alert(1)</script><img src=x onerror=alert(2)>"\'';
const o = { number: 1, makerName: evil, makerSlug: 'x', thankYouNote: evil, lines: [{ title: evil, imageUrl: 'javascript:alert(1)', variant: { [evil]: evil }, qty: 2, priceCents: 1000 }],
  itemsCents: 2000, shippingCents: 490, giftWrapCents: 500, totalCents: 2990, delivery: 'locker', lockerAddress: evil, shipBy: new Date().toISOString(),
  trackingNumber: evil, trackingUrl: 'javascript:alert(3)', gift: { toName: evil, note: evil, wrap: true } };
const all = [
  t.orderConfirmed({ buyerName: evil, orders: [o, o] }), t.orderShipped({ buyerName: evil, order: o }),
  t.orderDelivered({ buyerName: evil, order: o, reviewUrl: 'javascript:alert(4)' }),
  t.makerNewOrder({ makerName: evil, order: o, buyerFirstName: evil, buyerCity: evil, orderUrl: '/x' }),
  t.applicationReceived({ name: evil }), t.applicationApproved({ name: evil }),
];
assert.ok(all[0].html.includes('/account#orders'), 'confirmation link should open the order list');
assert.ok(all[0].text.includes('/account#orders'), 'plain text should link directly to orders');
for (const e of all) {
  assert.ok(!/<script/i.test(e.html), 'script tag leaked');
  assert.ok(!/<img src=x/i.test(e.html), 'img tag leaked');
  assert.ok(!/onerror=/i.test(e.html.replace(/onerror=alert\(2\)&gt;/g, '')), 'handler leaked');
  assert.ok(!/href="javascript:/i.test(e.html) && !/src="javascript:/i.test(e.html), 'javascript: url leaked');
  assert.ok(!/[\r\n]/.test(e.subject), 'newline in subject');
  assert.ok(e.text.length > 50);
}
console.log('ESCAPING OK for', all.length, 'emails');
