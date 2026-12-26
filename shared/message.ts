/**
 * The queue messages, and the sealing of its private part. A queue keeps messages for days when something is
 * down, so the network address travels encrypted.
 */
export interface Message {
  id: string;
  created_at: string;
  report: Record<string, unknown>;
  /** the sender's network address, sealed with QUEUE_KEY */
  sealed: string;
  delete_hash: string | null;
  /** time spent on the form */
  seconds?: number;
  consent: { version: number; model: boolean; commercial: boolean };
}

/** A reporter deletes their report. Only the hash of the code goes further than the intake Worker. */
export interface DeleteMessage {
  delete: { day: string; hash: string };
}

/** An answer in the AI debate. */
export interface VoteMessage {
  vote: { id: string; at: string; topic: string; first: boolean; sealed: string };
}

/** A company someone asked for. Nothing about who asked. */
export interface RequestMessage {
  request: { id: string; at: string; name: string; site: string };
}

const encoder = new TextEncoder();
export const sha256 = async (text: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const aesKey = async (secret: string) =>
  crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', encoder.encode(secret)), 'AES-GCM', false, ['encrypt', 'decrypt']);

export async function seal(text: string, secret: string, id: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(id) }, await aesKey(secret), encoder.encode(text));
  return `${toBase64(iv)}.${toBase64(new Uint8Array(data))}`;
}
export async function open(sealed: string, secret: string, id: string): Promise<string> {
  const [iv, data] = sealed.split('.').map(fromBase64);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(id) }, await aesKey(secret), data));
}
