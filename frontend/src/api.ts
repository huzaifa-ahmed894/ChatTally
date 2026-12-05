/// <reference types="vite/client" />
const API_BASE =
  import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api';

export interface ExtractedEntity {
  type: 'udhaar' | 'promise' | 'expense' | 'unknown';
  person: string | null;
  amount: number | null;
  direction: 'lent' | 'borrowed' | null;
  date_relative: string | null;
  date_resolved: string | null;
  description: string | null;
  confidence: number;
}

export interface PostMessageResponse {
  message: {
    id: string;
    rawText: string;
    createdAt: string;
  };
  provider: 'gemini' | 'groq';
  entities: ExtractedEntity[];
  created: Array<{ type: string; id: string }>;
  queued: Array<{ id: string; confidence: number }>;
}

export interface UdhaarRecordItem {
  id: string;
  amount: string;
  direction: 'lent' | 'borrowed';
  txnDate: string;
  status: 'unconfirmed' | 'confirmed' | 'settled' | 'disputed';
  createdAt: string;
  contact: {
    id: string;
    name: string;
  };
  sourceMessage: {
    id: string;
    rawText: string;
  };
}

export interface ConfirmReviewPayload {
  type?: 'udhaar' | 'promise' | 'expense';
  person?: string | null;
  amount?: number | null;
  direction?: 'lent' | 'borrowed' | null;
  description?: string | null;
}

export async function postMessage(text: string): Promise<PostMessageResponse> {
  const res = await fetch(`${API_BASE}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `Failed to send message (${res.status})`);
  }
  return res.json();
}

export async function fetchUdhaar(): Promise<UdhaarRecordItem[]> {
  const res = await fetch(`${API_BASE}/tabs/udhaar`);
  if (!res.ok) {
    throw new Error(`Failed to load udhaar records (${res.status})`);
  }
  return res.json();
}

export async function confirmReviewItem(
  reviewId: string,
  payload?: ConfirmReviewPayload,
) {
  const res = await fetch(`${API_BASE}/review-queue/${reviewId}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload ?? {}),
  });
  if (!res.ok) {
    let message = 'Please fill in the missing details before confirming.';
    try {
      const data = (await res.json()) as { message?: string | string[] };
      if (Array.isArray(data.message)) {
        message = data.message.join(', ');
      } else if (typeof data.message === 'string' && data.message.trim()) {
        message = data.message;
      }
    } catch {
      // keep friendly fallback message
    }
    throw new Error(message);
  }
  return res.json();
}
