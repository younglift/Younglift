// C2 emails (draft 2026-12-08). Copy follows the site: short sentences, the maker's name (never she/her, FIXES 12.4),
// prices like "95€", order numbers like #UL-1043. Data comes in as plain objects so the same templates work with
// the mock today and with Supabase + Stripe webhooks later (phase 2: applications, phase 4: orders).
import { type Email, button, day, divider, esc, formatEUR, formatEURExact, frame, label, lead, note, pieceRow, rows, section, small, steps, title } from './layout';

export type MailLine = { title: string; imageUrl?: string; variant?: Record<string, string>; qty: number; priceCents: number; madeToOrder?: boolean }
export type MailOrder = {
  number: number; makerName: string; makerSlug: string; thankYouNote?: string
  lines: MailLine[]; itemsCents: number; shippingCents: number; giftWrapCents: number; totalCents: number
  delivery: 'locker' | 'door'; lockerAddress?: string; shipBy: string
  trackingNumber?: string; trackingUrl?: string
  gift?: { toName: string; note: string; wrap: boolean }
}
const num = (n: number) => `#UL-${n}`;
const what = (o: MailOrder) => (o.lines.length === 1 ? o.lines[0].title : `${o.lines.length} pieces`);
const where = (o: MailOrder) => (o.delivery === 'locker' ? `Parcel locker${o.lockerAddress ? `: ${o.lockerAddress}` : ''}` : 'To your door');
const totals = (o: MailOrder) => rows([
  ['Pieces', formatEURExact(o.itemsCents)],
  ['Delivery', o.shippingCents ? formatEURExact(o.shippingCents) : 'Free'],
  ...(o.giftWrapCents ? [['Gift wrap', formatEURExact(o.giftWrapCents)] as [string, string]] : []),
  ['Total', formatEURExact(o.totalCents)],
], true);
const linesText = (o: MailOrder) => o.lines.map((l) => `- ${l.title}${l.variant ? ` (${Object.entries(l.variant).map(([k, v]) => `${k} ${v}`).join(', ')})` : ''}${l.qty > 1 ? ` x${l.qty}` : ''}: ${formatEUR(l.priceCents * l.qty)}`).join('\n');

// ---------- buyer ----------

/** Right after paying. One email for the whole checkout ("Pay for all"): one card per maker, each ships on its own. */
export function orderConfirmed(d: { buyerName: string; orders: MailOrder[] }): Email {
  const total = d.orders.reduce((a, o) => a + o.totalCents, 0);
  const many = d.orders.length > 1;
  const body = `${title(`Thank you, ${d.buyerName}!`)}
${lead(many ? `Your order went to ${d.orders.length} makers. Each one packs and sends their own parcel.` : `${d.orders[0].makerName} got your order and will pack it by hand.`)}
${d.orders.map((o) => section(`
  ${label(`${num(o.number)} · from ${o.makerName}`)}
  ${steps(0)}
  <div style="height:10px;line-height:10px;font-size:1px;">&nbsp;</div>
  ${o.lines.map(pieceRow).join('')}
  ${small(o.lines.some((l) => l.madeToOrder) ? `${o.makerName} makes it for you and sends it by ${day(o.shipBy)}.` : `${o.makerName} sends it by ${day(o.shipBy)}.`)}
  ${o.gift ? small(`A gift for ${o.gift.toName}${o.gift.wrap ? ', gift-wrapped' : ''}. No prices in the parcel.`) : ''}
  ${o.thankYouNote ? `<div style="height:12px;line-height:12px;font-size:1px;">&nbsp;</div>${note(o.thankYouNote)}` : ''}
  ${divider()}
  ${totals(o)}
`)).join('')}
${many ? `${rows([['Paid in total', formatEURExact(total)]], true)}${divider()}` : ''}
${label('Delivery')}<div style="font-size:14px;color:#e8e2d6;line-height:1.5;margin:0 0 18px;">${esc(where(d.orders[0]))}</div>
${button('See your order', '/account#orders')}
${small('Ready pieces can be returned within 14 days of delivery. The maker gets paid when your parcel is on its way.')}`;
  const text = `Thank you, ${d.buyerName}!\n\n${d.orders.map((o) => `${num(o.number)} from ${o.makerName}\n${linesText(o)}\nDelivery: ${o.shippingCents ? formatEURExact(o.shippingCents) : 'Free'}${o.giftWrapCents ? `\nGift wrap: ${formatEURExact(o.giftWrapCents)}` : ''}\nTotal: ${formatEURExact(o.totalCents)}\nSends by ${day(o.shipBy)}.`).join('\n\n')}\n\nDelivery: ${where(d.orders[0])}\nYour order: https://www.upliftmakers.com/account#orders\n\nReady pieces can be returned within 14 days of delivery.`;
  return frame({
    subject: many ? `Your Uplift order: ${d.orders.length} makers are packing` : `${d.orders[0].makerName} is packing your ${what(d.orders[0])}`,
    preheader: many ? `${formatEURExact(total)} paid. Each maker sends their own parcel.` : `Order ${num(d.orders[0].number)} · ${formatEURExact(d.orders[0].totalCents)} paid.`,
    body, text, why: 'You get this email because you ordered on Uplift.',
  });
}

/** The maker pressed "Mark as shipped". */
export function orderShipped(d: { buyerName: string; order: MailOrder }): Email {
  const o = d.order;
  const track = o.trackingUrl ? button('Track your parcel', o.trackingUrl) : '';
  const body = `${title('It’s on its way!')}
${lead(`${o.makerName} just sent your ${what(o)}.`)}
${section(`
  ${label(`${num(o.number)} · from ${o.makerName}`)}
  ${steps(2)}
  <div style="height:10px;line-height:10px;font-size:1px;">&nbsp;</div>
  ${o.lines.map(pieceRow).join('')}
  ${o.trackingNumber ? `${divider()}${rows([['Tracking number', o.trackingNumber], ['Delivery', o.delivery === 'locker' ? 'Parcel locker' : 'To your door']])}` : ''}
`)}
${track}
${small(o.delivery === 'locker' ? 'You’ll get a code from the parcel locker when it arrives.' : 'The courier will contact you before delivery.')}`;
  const text = `It's on its way!\n\n${o.makerName} just sent your ${what(o)} (${num(o.number)}).\n${linesText(o)}${o.trackingNumber ? `\nTracking number: ${o.trackingNumber}` : ''}${o.trackingUrl ? `\nTrack: ${o.trackingUrl}` : ''}`;
  return frame({ subject: `${o.makerName} sent your ${what(o)}`, preheader: o.trackingNumber ? `Tracking number ${o.trackingNumber}` : `Order ${num(o.number)} is on its way.`, body, text, why: 'You get this email because you ordered on Uplift.' });
}

/** A day after delivery: did it arrive well? Ask for a review, remind about returns. */
export function orderDelivered(d: { buyerName: string; order: MailOrder; reviewUrl: string }): Email {
  const o = d.order;
  const body = `${title('Did it arrive well?')}
${lead(`Hi ${d.buyerName}, your ${what(o)} from ${o.makerName} has arrived. A few words from you mean a lot to a small maker.`)}
${section(`${steps(3)}<div style="height:10px;line-height:10px;font-size:1px;">&nbsp;</div>${o.lines.map(pieceRow).join('')}`)}
${button(`Review ${o.makerName}`, d.reviewUrl)}
${small(`Something wrong? Write to ${o.makerName} first. Ready pieces can be returned within 14 days.`)}`;
  const text = `Did it arrive well?\n\nHi ${d.buyerName}, your ${what(o)} from ${o.makerName} has arrived. A few words from you mean a lot to a small maker.\nReview: ${d.reviewUrl.startsWith('http') ? d.reviewUrl : `https://www.upliftmakers.com${d.reviewUrl}`}\n\nSomething wrong? Write to ${o.makerName} first. Ready pieces can be returned within 14 days.`;
  return frame({ subject: `How do you like your ${what(o)}?`, preheader: `Leave ${o.makerName} a review, it takes a minute.`, body, text, why: 'You get this email because you ordered on Uplift.' });
}

// ---------- maker ----------

/** A new order for the maker. */
export function makerNewOrder(d: { makerName: string; order: MailOrder; buyerFirstName: string; buyerCity: string; orderUrl: string }): Email {
  const o = d.order;
  const body = `${title(`New order, ${d.makerName}!`)}
${lead(`${d.buyerFirstName} from ${d.buyerCity} bought ${o.lines.length === 1 ? `your ${o.lines[0].title}` : `${o.lines.length} pieces`}. Please send it by ${day(o.shipBy)}.`)}
${section(`
  ${label(num(o.number))}
  ${o.lines.map(pieceRow).join('')}
  ${divider()}
  ${rows([['Delivery', o.delivery === 'locker' ? 'Parcel locker' : 'To the door'], ['Send by', day(o.shipBy)], ['You get', `${formatEURExact(o.itemsCents + o.shippingCents + o.giftWrapCents)} before Uplift’s fee`]])}
  ${o.gift ? `${divider()}${label(`It’s a gift for ${o.gift.toName}${o.gift.wrap ? ', please gift-wrap it' : ''}`)}${o.gift.note ? note(o.gift.note) : ''}${small('Don’t put prices in the parcel.')}` : ''}
`)}
${button('Open the order', d.orderUrl)}
${small('Press “Mark as shipped” in Studio when it’s sent. You get paid as soon as the parcel is on its way.')}`;
  const text = `New order, ${d.makerName}!\n\n${d.buyerFirstName} from ${d.buyerCity} bought:\n${linesText(o)}\nSend by ${day(o.shipBy)}.${o.gift ? `\nGift for ${o.gift.toName}${o.gift.wrap ? ' (gift wrap)' : ''}: "${o.gift.note}". No prices in the parcel.` : ''}\n\nOpen the order: https://www.upliftmakers.com${d.orderUrl}\nPress "Mark as shipped" in Studio when it's sent.`;
  return frame({ subject: `New order ${num(o.number)}: ${what(o)}`, preheader: `Send it by ${day(o.shipBy)}.`, body, text, why: 'You get this email because you sell on Uplift.' });
}

/** Right after "Send to Uplift" (Studio v2): the shop exists, hidden, waiting for review. */
export function applicationReceived(d: { name: string }): Email {
  const body = `${title(`Thanks, ${d.name}!`)}
${lead('We got your shop. We look at every shop by hand: that it’s made by you, by hand, and well finished. We reply within 3 days.')}
${section(`${label('Meanwhile, finish your shop')}
  <div style="font-size:15px;line-height:1.6;color:#fffaed;">A short video of you at work (15–60 s).<br>More pieces: shops with 6 or more sell more.<br>Gift wrap and free shipping, if you like.</div>
  ${small('Your shop stays hidden until we say yes.')}`)}
${button('Open my studio', '/studio')}
${small('Want to add something? Just reply to this email.')}`;
  const text = `Thanks, ${d.name}!\n\nWe got your shop. We look at every shop by hand and reply within 3 days.\n\nMeanwhile, finish your shop: a short video of you at work, more pieces (shops with 6 or more sell more), gift wrap and free shipping if you like.\nYour shop stays hidden until we say yes.\n\nOpen your studio: https://www.upliftmakers.com/studio`;
  return frame({ subject: 'We got your shop', preheader: 'We reply within 3 days. Your shop stays hidden until then.', body, text, why: 'You get this email because you opened a shop on Uplift.' });
}

/** Approved in /admin (Studio v2): connect payouts and go live. */
export function applicationApproved(d: { name: string }): Email {
  const body = `${title(`You’re in, ${d.name}!`)}
${lead('We loved your work. One step and buyers can find your shop.')}
${section(`${label('Before you go live')}
  <div style="font-size:15px;line-height:1.6;color:#fffaed;">Connect payouts, so we can send you the money (5 minutes).<br>Then press Go live.</div>
  ${small('A video and more pieces are optional, but buyers love them.')}`)}
${button('Open my studio', '/studio')}
${small('Sign in with this email address. Questions? Reply here, we’re happy to help.')}`;
  const text = `You're in, ${d.name}!\n\nWe loved your work. One step and buyers can find your shop:\nConnect payouts (5 minutes), then press Go live.\nA video and more pieces are optional, but buyers love them.\n\nOpen your studio: https://www.upliftmakers.com/studio\nSign in with this email address.`;
  return frame({ subject: `You’re in, ${d.name}! Connect payouts and go live`, preheader: 'One step and buyers can find your shop.', body, text, why: 'You get this email because you opened a shop on Uplift.' });
}
