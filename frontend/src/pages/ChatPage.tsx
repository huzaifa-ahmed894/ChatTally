import { FormEvent, useState } from 'react';
import {
  confirmReviewItem,
  ExtractedEntity,
  postMessage,
  PostMessageResponse,
} from '../api';

interface ReviewItemState {
  reviewId: string;
  entity: ExtractedEntity;
  status: 'pending' | 'confirmed' | 'edited';
}

type ThreadItem =
  | { id: string; role: 'user'; text: string }
  | { id: string; role: 'agent'; text: string }
  | { id: string; role: 'review'; review: ReviewItemState };

function formatAcknowledgment(res: PostMessageResponse): string {
  const highConfidence = res.entities.filter((e) => e.confidence >= 0.7);
  if (highConfidence.length === 0 && res.queued.length > 0) {
    const cleanText = res.message.rawText.replace(/^["'“”]+|["'“”]+$/g, '');
    return `Yeh theek hai? "${cleanText}"`;
  }
  if (highConfidence.length === 0) {
    return 'Ji, samajh gaya — record kar liya.';
  }

  const parts = highConfidence.map((e) => {
    if (e.type === 'udhaar') {
      const who = e.person ?? 'Unknown';
      const amt = e.amount !== null ? `Rs ${e.amount}` : 'amount?';
      return `${who}, ${amt}`;
    }
    if (e.type === 'promise') {
      const datePart = e.date_resolved ? ` (${e.date_resolved})` : '';
      return `Wada: ${e.description ?? 'task'}${datePart}`;
    }
    if (e.type === 'expense') {
      const amt = e.amount !== null ? `Rs ${e.amount}` : '';
      return `${e.description ?? 'Kharch'} ${amt}`.trim();
    }
    return e.description ?? 'Item';
  });

  return `Ji, likh liya: ${parts.join(' · ')}.`;
}

function ReviewCard({
  item,
  onResolved,
}: {
  item: ReviewItemState;
  onResolved: (reviewId: string, status: 'confirmed' | 'edited') => void;
}) {
  const [editing, setEditing] = useState(false);
  const [person, setPerson] = useState(item.entity.person ?? '');
  const [amount, setAmount] = useState(
    item.entity.amount !== null ? String(item.entity.amount) : '',
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasRequiredFields =
    item.entity.type === 'promise'
      ? true
      : item.entity.type === 'expense'
        ? item.entity.amount !== null
        : Boolean(item.entity.person?.trim()) && item.entity.amount !== null;

  async function handleConfirm() {
    setSaving(true);
    setError(null);
    try {
      await confirmReviewItem(item.reviewId);
      onResolved(item.reviewId, 'confirmed');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Please fill in the missing details before confirming.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await confirmReviewItem(item.reviewId, {
        type: item.entity.type === 'unknown' ? 'udhaar' : item.entity.type,
        person: person.trim() || null,
        amount: amount.trim() ? Number(amount) : null,
      });
      setEditing(false);
      onResolved(item.reviewId, 'edited');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSaving(false);
    }
  }

  if (item.status !== 'pending') {
    return (
      <div className="review-card">
        <span className="review-card-title">
          {item.status === 'confirmed'
            ? 'Confirmed & saved'
            : 'Edited & saved'}
        </span>
      </div>
    );
  }

  return (
    <div className="review-card">
      <div className="review-card-title">
        Did I get this right? ({Math.round(item.entity.confidence * 100)}%
        confidence)
      </div>
      <div className="review-card-body">
        Type: <strong>{item.entity.type}</strong> · Person:{' '}
        <strong>{item.entity.person ?? '—'}</strong> · Amount:{' '}
        <strong>
          {item.entity.amount !== null ? `Rs ${item.entity.amount}` : '—'}
        </strong>
      </div>

      {editing ? (
        <form className="review-edit-form" onSubmit={handleSaveEdit}>
          <input
            className="review-edit-input"
            placeholder="Person"
            value={person}
            onChange={(e) => setPerson(e.target.value)}
          />
          <input
            className="review-edit-input"
            type="number"
            placeholder="Amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <button className="btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </button>
          <button
            className="btn-link"
            type="button"
            onClick={() => setEditing(false)}
          >
            Cancel
          </button>
        </form>
      ) : (
        <div className="review-card-actions">
          <button
            className="btn-primary"
            type="button"
            disabled={saving || !hasRequiredFields}
            onClick={handleConfirm}
          >
            {saving ? 'Confirming...' : 'Confirm'}
          </button>
          <button
            className="btn-link"
            type="button"
            onClick={() => setEditing(true)}
          >
            Edit
          </button>
        </div>
      )}

      {!editing && !hasRequiredFields && (
        <div className="bubble-meta">
          Fill in missing details via Edit before confirming.
        </div>
      )}

      {error && <div className="bubble-meta">{error}</div>}
    </div>
  );
}

export function ChatPage() {
  const [thread, setThread] = useState<ThreadItem[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;

    const userItemId = `u-${Date.now()}`;
    setThread((prev) => [...prev, { id: userItemId, role: 'user', text }]);
    setInput('');
    setSending(true);

    try {
      const res = await postMessage(text);
      const ackItem: ThreadItem = {
        id: `a-${res.message.id}`,
        role: 'agent',
        text: formatAcknowledgment(res),
      };

      const lowConfidence = res.entities.filter((ent) => ent.confidence < 0.7);
      const reviewItems: ThreadItem[] = res.queued.map((q, idx) => ({
        id: `r-${q.id}`,
        role: 'review',
        review: {
          reviewId: q.id,
          entity: lowConfidence[idx] ?? {
            type: 'unknown',
            person: null,
            amount: null,
            direction: null,
            date_relative: null,
            date_resolved: null,
            description: text,
            confidence: q.confidence,
          },
          status: 'pending',
        },
      }));

      setThread((prev) => [...prev, ackItem, ...reviewItems]);
    } catch (err) {
      setThread((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'agent',
          text:
            err instanceof Error
              ? `Masla aa gaya: ${err.message}`
              : 'Masla aa gaya — dobara koshish karein.',
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleReviewResolved(
    reviewId: string,
    status: 'confirmed' | 'edited',
  ) {
    setThread((prev) =>
      prev.map((item) =>
        item.role === 'review' && item.review.reviewId === reviewId
          ? { ...item, review: { ...item.review, status } }
          : item,
      ),
    );
  }

  return (
    <section className="chat-container">
      <div className="chat-thread">
        {thread.length === 0 ? (
          <div className="chat-empty">
            Just say it. ChatTally keeps the tally.
            <br />
            Try: &ldquo;Ali ne 500 udhaar liya&rdquo;
          </div>
        ) : (
          thread.map((item) => {
            if (item.role === 'review') {
              return (
                <div key={item.id} className="bubble-row agent">
                  <ReviewCard
                    item={item.review}
                    onResolved={handleReviewResolved}
                  />
                </div>
              );
            }
            return (
              <div key={item.id} className={`bubble-row ${item.role}`}>
                <div className={`bubble ${item.role}`}>{item.text}</div>
              </div>
            );
          })
        )}
      </div>

      <form className="chat-composer" onSubmit={handleSubmit}>
        <input
          className="chat-input"
          type="text"
          placeholder="Likhein... e.g. Ali ne 500 udhaar liya"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={sending}
        />
        <button
          className="btn-primary"
          type="submit"
          disabled={sending || !input.trim()}
        >
          {sending ? 'Sending...' : 'Send'}
        </button>
      </form>
    </section>
  );
}
