import type { ChatMessage } from '@/lib/types';
import { CHAT_LINK_PREFIX } from '@/lib/data/chat';

/** A PDF or text file in a chat. Only download-only bytes (demo) or a signed download link from our private chat bucket (live). */
export default function ChatDocument({ message }: { message: ChatMessage }) {
  const { fileName, fileUrl } = message;
  if (!fileName || !fileUrl) return null;
  const demo = fileUrl.startsWith('data:application/octet-stream;base64,');
  const live = CHAT_LINK_PREFIX.length > 30 && fileUrl.startsWith(CHAT_LINK_PREFIX);
  if (!demo && !live) return null;
  return <a className="underline chat-download" href={fileUrl} download={fileName} rel="noopener noreferrer">Download {fileName}</a>;
}
