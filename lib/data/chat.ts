'use client';
// Phase 3 (2026-12-29): messages between buyers and makers live in Supabase (supabase/migrations/0010_messages.sql).
// This file only talks to Supabase and maps rows <-> ChatMessage. Thread logic (inbox, unread, Studio) stays in ./mock.
// Attachments sit in the private "chat" bucket under <maker_id>/<buyer_id>/ and are shown through short-lived signed links.
import type { ChatMessage } from '@/lib/types';
import { supabase } from '@/lib/auth/supabase';
import { resize } from './catalog';

type Row = Record<string, unknown>;
const s = (x: unknown) => (typeof x === 'string' ? x : '');
const SIGN_SECONDS = 6 * 60 * 60;
const BASE = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/$/, '');
/** Only links to our own private chat bucket may be offered as downloads (ChatDocument). */
export const CHAT_LINK_PREFIX = BASE + '/storage/v1/object/sign/chat/';

async function sbOrThrow() { const sb = await supabase(); if (!sb) throw new Error('Supabase is not configured'); return sb; }
const check = <T extends { error: unknown }>(r: T) => { if (r.error) throw r.error; return r; };

export type ChatRow = {
  id: string; makerId: string; buyerId: string; fromBuyer: boolean; text: string; at: string;
  productId?: string; path?: string; name?: string; kind?: 'image' | 'file';
};
export function toRow(r: Row): ChatRow {
  const kind = s(r.attachment_kind);
  return {
    id: s(r.id), makerId: s(r.maker_id), buyerId: s(r.buyer_id), fromBuyer: r.from_buyer === true, text: s(r.body), at: s(r.created_at),
    productId: s(r.product_id) || undefined, path: s(r.attachment_path) || undefined, name: s(r.attachment_name) || undefined,
    kind: kind === 'image' || kind === 'file' ? kind : undefined,
  };
}
/** me = the signed-in user. A message in my own buyer thread has no `buyer` (the app's "me"); in my shop's threads it carries the buyer's id. */
export function toMessage(r: ChatRow, me: string, links: Map<string, string>, names: Map<string, string>): ChatMessage {
  const link = r.path ? links.get(r.path) : undefined;
  const mine = r.buyerId === me;
  return {
    id: r.id, makerId: r.makerId, fromMe: r.fromBuyer, text: r.text, at: r.at, productId: r.productId,
    ...(mine ? {} : { buyer: r.buyerId, buyerName: names.get(r.buyerId) }),
    ...(r.kind === 'image' && link ? { imageUrl: link } : {}),
    ...(r.kind === 'file' && link ? { fileName: r.name ?? 'file', fileUrl: link } : {}),
  };
}

const COLS = 'id, maker_id, buyer_id, from_buyer, body, product_id, attachment_path, attachment_name, attachment_kind, created_at';

export type ChatLoad = { rows: ChatRow[]; reads: Map<string, string>; names: Map<string, string>; links: Map<string, string> };
/** All threads I'm in: as a buyer, and as the owner of my shop (RLS returns exactly these). Newest 3000. */
export async function fetchChats(myMakerId: string | null): Promise<ChatLoad> {
  const sb = await sbOrThrow();
  const [msgs, reads, names] = await Promise.all([
    sb.from('messages').select(COLS).order('created_at', { ascending: false }).limit(3000),
    sb.from('message_reads').select('maker_id, buyer_id, read_at'),
    myMakerId ? sb.rpc('chat_buyer_names', { m: myMakerId }) : Promise.resolve({ data: [], error: null }),
  ]);
  check(msgs); check(reads);
  const rows = ((msgs.data ?? []) as Row[]).map(toRow).reverse();
  const readMap = new Map<string, string>();
  for (const r of (reads.data ?? []) as Row[]) readMap.set(threadKey(s(r.maker_id), s(r.buyer_id)), s(r.read_at));
  const nameMap = new Map<string, string>();
  if (!names.error) for (const r of (names.data ?? []) as Row[]) if (s(r.first_name)) nameMap.set(s(r.buyer_id), s(r.first_name));
  return { rows, reads: readMap, names: nameMap, links: await signLinks(rows) };
}
export const threadKey = (makerId: string, buyerId: string) => makerId + ':' + buyerId;

export async function buyerNames(makerId: string): Promise<Map<string, string>> {
  const sb = await sbOrThrow();
  const r = await sb.rpc('chat_buyer_names', { m: makerId });
  const out = new Map<string, string>();
  if (!r.error) for (const x of (r.data ?? []) as Row[]) if (s(x.first_name)) out.set(s(x.buyer_id), s(x.first_name));
  return out;
}

/** Signed links for attachments (photos open inline, files download under their own name). */
export async function signLinks(rows: ChatRow[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const withFiles = rows.filter((r) => r.path);
  if (!withFiles.length) return out;
  const sb = await sbOrThrow();
  const images = withFiles.filter((r) => r.kind === 'image').map((r) => r.path!);
  if (images.length) {
    const res = await sb.storage.from('chat').createSignedUrls(images, SIGN_SECONDS);
    for (const x of res.data ?? []) if (x.signedUrl && x.path) out.set(x.path, x.signedUrl);
  }
  await Promise.all(withFiles.filter((r) => r.kind === 'file').map(async (r) => {
    const res = await sb.storage.from('chat').createSignedUrl(r.path!, SIGN_SECONDS, { download: r.name ?? true });
    if (res.data?.signedUrl) out.set(r.path!, res.data.signedUrl);
  }));
  return out;
}

/** Upload a chat attachment into the thread's folder. Photos are re-encoded as JPEG (no location data, smaller). */
export async function uploadAttachment(file: File, makerId: string, buyerId: string): Promise<{ path: string; name: string; kind: 'image' | 'file' }> {
  const sb = await sbOrThrow();
  const image = file.type.startsWith('image/');
  const body: Blob = image ? await resize(file, 1600, 0.85) : file;
  const ext = image ? 'jpg' : /\.pdf$/i.test(file.name) ? 'pdf' : 'txt';
  const type = image ? 'image/jpeg' : ext === 'pdf' ? 'application/pdf' : 'text/plain';
  const path = `${makerId}/${buyerId}/${crypto.randomUUID()}.${ext}`;
  check(await sb.storage.from('chat').upload(path, body, { contentType: type, upsert: false }));
  const name = image ? 'photo.jpg' : file.name.slice(0, 200);
  return { path, name, kind: image ? 'image' : 'file' };
}

export async function insertMessage(m: { makerId: string; buyerId: string; fromBuyer: boolean; text: string; productId?: string; attachment?: { path: string; name: string; kind: 'image' | 'file' } }): Promise<ChatRow> {
  const sb = await sbOrThrow();
  const r = check(await sb.from('messages').insert({
    maker_id: m.makerId, buyer_id: m.buyerId, from_buyer: m.fromBuyer, body: m.text, product_id: m.productId ?? null,
    attachment_path: m.attachment?.path ?? null, attachment_name: m.attachment?.name ?? null, attachment_kind: m.attachment?.kind ?? null,
  }).select(COLS).single());
  return toRow(r.data as Row);
}

export async function markRead(makerId: string, buyerId: string) {
  const sb = await sbOrThrow();
  check(await sb.from('message_reads').upsert({ maker_id: makerId, buyer_id: buyerId, read_at: new Date().toISOString() }, { onConflict: 'user_id,maker_id,buyer_id' }));
}

/** New messages in any of my threads, live. Returns a stop function. */
export async function subscribeChats(me: string, onRow: (r: ChatRow) => void, onReconnect: () => void): Promise<() => void> {
  const sb = await sbOrThrow();
  let joined = false;
  const ch = sb.channel('chat-' + me)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (p) => onRow(toRow(p.new as Row)))
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') { if (joined) onReconnect(); joined = true; }
    });
  return () => { void sb.removeChannel(ch); };
}
