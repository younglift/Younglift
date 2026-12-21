import type { ChatMessage } from '@/lib/types';

export default function ChatDocument({ message }: { message: ChatMessage }) {
  const { fileName, fileUrl } = message;
  if (!fileName || !fileUrl?.startsWith('data:application/octet-stream;base64,')) return null;
  return <a className="underline chat-download" href={fileUrl} download={fileName}>Download {fileName}</a>;
}
