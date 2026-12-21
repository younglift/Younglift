export const MAX_CHAT_FILE = 1024 * 1024;
export const CHAT_ACCEPT = 'image/*,.pdf,.txt';

export function fileProblem(file: Pick<File, 'type' | 'name' | 'size'>) {
  if (!file.size) return 'This file is empty.';
  if (file.type.startsWith('image/')) return '';
  if (!/\.(pdf|txt)$/i.test(file.name)) return 'Choose a photo, PDF or text file.';
  if (file.size > MAX_CHAT_FILE) return 'Choose a PDF or text file up to 1 MB.';
  return '';
}

// Use download-only bytes. Never render a user-supplied document as page content.
export async function readDocument(file: File) {
  if (fileProblem(file)) throw new Error('Unsupported file');
  const bytes = await file.arrayBuffer();
  if (/\.pdf$/i.test(file.name)) {
    if (new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') throw new Error('Invalid PDF');
  } else {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reader.onabort = () => reject(new Error('File read failed'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(new Blob([bytes], { type: 'application/octet-stream' }));
  });
}
