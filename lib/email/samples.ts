// Example data for the email previews (/dev/emails, not on the live site). Same makers and pieces as the demo.
import type { Email } from './layout';
import { type MailOrder, applicationApproved, applicationReceived, makerNewOrder, orderConfirmed, orderDelivered, orderShipped } from './templates';

const inDays = (d: number) => new Date(Date.now() + d * 864e5).toISOString();

const inez: MailOrder = {
  number: 1043, makerName: 'Inez', makerSlug: 'inez',
  thankYouNote: 'Thank you for choosing a piece from my bench. I hope it feels like yours from day one. Inez',
  lines: [
    { title: 'Pink stone necklace', imageUrl: '/img/pink-necklace.jpg', qty: 1, priceCents: 9500 },
    { title: 'Flow ring', imageUrl: '/img/flow-ring.jpg', variant: { 'Size (EU)': '54' }, qty: 1, priceCents: 14500, madeToOrder: true },
  ],
  itemsCents: 24000, shippingCents: 0, giftWrapCents: 500, totalCents: 24500,
  delivery: 'locker', lockerAddress: 'Omniva · Vilnius, Užupio g. 9', shipBy: inDays(14),
  gift: { toName: 'Ona', note: 'Happy birthday, sis! Wear it to the concert.', wrap: true },
};
const mara: MailOrder = {
  number: 1044, makerName: 'Mara', makerSlug: 'mara',
  thankYouNote: 'Thank you! Every piece is wrapped twice, so it gets to you in one piece. Mara',
  lines: [{ title: 'Speckled plates', imageUrl: '/img/plates.jpg', qty: 1, priceCents: 6800 }],
  itemsCents: 6800, shippingCents: 490, giftWrapCents: 0, totalCents: 7290,
  delivery: 'locker', lockerAddress: 'Omniva · Vilnius, Užupio g. 9', shipBy: inDays(2),
};

export const SAMPLES: Record<string, { name: string; who: 'Buyer' | 'Maker'; make: () => Email }> = {
  'order-confirmed': { name: 'Order confirmed (2 makers)', who: 'Buyer', make: () => orderConfirmed({ buyerName: 'Lina', orders: [inez, mara] }) },
  'order-confirmed-one': { name: 'Order confirmed (1 maker)', who: 'Buyer', make: () => orderConfirmed({ buyerName: 'Lina', orders: [mara] }) },
  'order-shipped': { name: 'Order shipped', who: 'Buyer', make: () => orderShipped({ buyerName: 'Lina', order: { ...mara, trackingNumber: 'CE473920115LT', trackingUrl: 'https://www.omniva.lt/' } }) },
  'order-delivered': { name: 'Delivered: leave a review', who: 'Buyer', make: () => orderDelivered({ buyerName: 'Lina', order: mara, reviewUrl: '/account#orders' }) },
  'maker-new-order': { name: 'New order (to the maker)', who: 'Maker', make: () => makerNewOrder({ makerName: 'Inez', order: inez, buyerFirstName: 'Lina', buyerCity: 'Vilnius', orderUrl: '/studio/orders/o-1043' }) },
  'application-received': { name: 'Application received', who: 'Maker', make: () => applicationReceived({ name: 'Rūta' }) },
  'application-approved': { name: 'Application approved', who: 'Maker', make: () => applicationApproved({ name: 'Rūta' }) },
};
