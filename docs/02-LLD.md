# ChatTally — Low-Level Design (LLD)

**Audience:** Coding agent / implementation reference
**Depends on:** `01-HLD.md`

---

## 1. Database Schema (PostgreSQL)

```mermaid
erDiagram
    USERS ||--o{ MESSAGES : sends
    USERS ||--o{ CONTACTS : has
    USERS ||--o{ UDHAAR_RECORDS : owns
    USERS ||--o{ PROMISES : owns
    USERS ||--o{ EXPENSES : owns
    USERS ||--o{ CUSTOM_TABS : defines
    MESSAGES ||--o| UDHAAR_RECORDS : "source of"
    MESSAGES ||--o| PROMISES : "source of"
    MESSAGES ||--o| EXPENSES : "source of"
    CONTACTS ||--o{ UDHAAR_RECORDS : involved_in
    CONTACTS ||--o{ PROMISES : involved_in
    UDHAAR_RECORDS ||--o{ PROMISES : "repayment promise"
    UDHAAR_RECORDS ||--o{ CONFIRMATIONS : requires

    USERS {
        uuid id PK
        string phone
        string name
        string password_hash
        timestamp created_at
    }

    CONTACTS {
        uuid id PK
        uuid user_id FK
        string name
        string phone
        string relationship_type
        float promise_kept_score
    }

    MESSAGES {
        uuid id PK
        uuid user_id FK
        text raw_text
        string input_type
        string audio_url
        timestamp created_at
    }

    UDHAAR_RECORDS {
        uuid id PK
        uuid user_id FK
        uuid contact_id FK
        uuid source_message_id FK
        numeric amount
        string direction
        date txn_date
        string status
        timestamp created_at
    }

    CONFIRMATIONS {
        uuid id PK
        uuid udhaar_id FK
        string confirm_token
        string channel
        string status
        timestamp sent_at
        timestamp responded_at
    }

    PROMISES {
        uuid id PK
        uuid user_id FK
        uuid contact_id FK
        uuid udhaar_id FK
        uuid source_message_id FK
        text description
        date due_date
        string status
        int escalation_step
        timestamp created_at
    }

    EXPENSES {
        uuid id PK
        uuid user_id FK
        uuid source_message_id FK
        string item
        numeric amount
        string category
        date txn_date
    }

    CUSTOM_TABS {
        uuid id PK
        uuid user_id FK
        string name
        jsonb schema_definition
        timestamp created_at
    }

    REVIEW_QUEUE {
        uuid id PK
        uuid user_id FK
        uuid source_message_id FK
        jsonb proposed_extraction
        float confidence
        string status
    }
```

---

## 2. Component Breakdown

### 2.1 Chat Service
- Receives message (text or audio blob).
- If audio: calls STT, stores both audio URL and transcript.
- Writes immutable `MESSAGES` row first (never mutate raw messages — traceability).
- Passes transcript + lightweight context (last N contacts, active tabs) to Extraction Service.

### 2.2 Extraction Service
- Wraps Claude API call with a strict system prompt (see §3).
- Output: single structured JSON object per message (can contain 0..N entities, e.g. one message might log both an udhaar and an expense).
- Confidence score per entity (0–1). Threshold configurable per tab type (e.g. udhaar amount mismatch = low confidence).
- Routes each entity to Tab Service (if confidence ≥ threshold) or Review Queue (if below).

### 2.3 Tab Service
- CRUD for Udhaar / Promises / Expenses / Custom tabs.
- Enforces `source_message_id` on every insert (hard constraint, not optional).
- Emits events (`udhaar.created`, `promise.due_soon`, etc.) for Notification Service to consume.
- Handles Undo: soft-delete flag + 10s client-side grace window before hard commit.

### 2.4 Confirmation Service
- Generates a signed, single-use `confirm_token` per udhaar record.
- Public (unauthenticated) web page at `/confirm/:token` — mobile-friendly, no login.
- On YES/NO tap: webhook/REST call back to API → updates `UDHAAR_RECORDS.status`.
- Expires tokens after 14 days (configurable).

### 2.5 WhatsApp Import Service
- Accepts `.txt` export upload.
- Parser regex per WhatsApp export format: `[date, time] Sender: message`.
- Batches messages (e.g. 50 at a time) through Extraction Service to control LLM cost/latency.
- Produces a "summary screen" aggregation: group by contact, sum udhaar, list open promises.

### 2.6 Notification Service
- Consumes due-date events from Scheduler.
- Picks tone/template based on `CONTACTS.relationship_type` and `escalation_step`.
- Escalation ladder: gentle (day of) → firm (3 days late) → direct (7 days late), capped.
- Sends via Twilio (sandbox demo) or Telegram Bot API.

### 2.7 Review Inbox Service
- Surfaces low-confidence extractions as swipeable/tappable cards: "Did I get this right?"
- One-tap confirm commits to the real tab; edit opens an inline form; reject discards (but raw message stays).

---

## 3. LLM Extraction Contract

**System prompt (concept, not final wording):**
> You are an entity extractor for a personal hisaab app. Given a message in Roman Urdu, Urdu, or English, return ONLY a JSON object matching the schema below. Do not include any other text.

**Expected output schema:**

```json
{
  "entities": [
    {
      "type": "udhaar | promise | expense | unknown",
      "person": "string|null",
      "amount": "number|null",
      "direction": "lent|borrowed|null",
      "date_relative": "string|null",
      "date_resolved": "ISO-8601 date|null",
      "description": "string|null",
      "confidence": "float 0-1"
    }
  ]
}
```

**Edge cases to handle explicitly:**
- Relative dates ("agle hafte", "kal", "Sunday ko") → resolve against message timestamp, store both raw phrase and resolved date.
- Multiple entities in one message ("Ali ne 500 liya, agle hafte dega") → split into linked `udhaar` + `promise` entities, with `promise.udhaar_ref` pointing back.
- Ambiguous amount or missing person → force `confidence < 0.5`, route to Review Queue, never silently guess.

---

## 4. API Endpoints (REST, representative)

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/messages` | Submit new text message |
| POST | `/api/messages/voice` | Upload voice note (multipart) |
| GET | `/api/tabs/udhaar` | List udhaar records (filters: contact, status) |
| GET | `/api/tabs/promises` | List promises |
| GET | `/api/tabs/expenses` | List expenses |
| POST | `/api/tabs/custom` | Create a custom/auto-suggested tab |
| GET | `/api/review-queue` | List pending low-confidence items |
| POST | `/api/review-queue/:id/confirm` | Confirm/edit a queued extraction |
| POST | `/api/udhaar/:id/send-confirmation` | Trigger confirmation link send |
| GET (public) | `/confirm/:token` | Borrower-facing confirmation page |
| POST (public) | `/confirm/:token/respond` | Borrower YES/NO webhook |
| POST | `/api/import/whatsapp` | Upload `.txt` chat export |
| GET | `/api/import/:id/summary` | Get import summary (grouped by contact) |

---

## 5. Frontend Component Map

```mermaid
flowchart TB
    APP[App Shell] --> NAV[Bottom/Side Nav]
    NAV --> CHATVIEW[Chat View<br/>message-yourself thread]
    NAV --> UDHAARTAB[Udhaar Tab]
    NAV --> PROMISETAB[Promises Tab]
    NAV --> EXPENSETAB[Expenses Tab]
    NAV --> CUSTOMTAB[Auto-suggested Tab]
    NAV --> REVIEWINBOX[Review Inbox]

    CHATVIEW --> MSGBUBBLE[Message Bubble]
    CHATVIEW --> VOICEBTN[Voice Note Button]
    CHATVIEW --> INLINECARD["Did I get this right?" Card]

    UDHAARTAB --> UDHAARCARD[Udhaar Item Card]
    UDHAARCARD --> SRCLINK[Source Message Link]
    UDHAARCARD --> CONFIRMBADGE[Confirmation Status Badge]

    PROMISETAB --> PROMISECARD[Promise Item Card]
    PROMISECARD --> SRCLINK

    REVIEWINBOX --> REVIEWCARD[Review Card: Confirm/Edit/Reject]
```

---

## 6. Status Enums

| Entity | Status values |
|---|---|
| Udhaar | `unconfirmed`, `confirmed`, `settled`, `disputed` |
| Promise | `pending`, `due_soon`, `overdue`, `kept`, `broken` |
| Confirmation | `sent`, `delivered`, `responded_yes`, `responded_no`, `expired` |
| Review item | `pending`, `confirmed`, `edited`, `rejected` |

---

## 7. Reminder Escalation Logic (pseudocode)

```
on daily_cron:
  for promise in promises where status in (pending, due_soon, overdue):
    days_overdue = today - promise.due_date
    if days_overdue < 0: continue  # not due yet
    tone = select_tone(contact.relationship_type, promise.escalation_step)
    if days_overdue == 0: step = "gentle"
    elif days_overdue <= 3: step = "firm"
    else: step = "direct"
    if step != promise.last_sent_step:
      send_message(contact, render_template(step, tone, promise))
      promise.escalation_step += 1
      promise.last_sent_step = step
```

---

## 8. Error Handling & Edge Cases Checklist

- [ ] STT returns empty/garbage → fall back to showing raw message, flag for manual tab assignment.
- [ ] LLM returns malformed JSON → retry once with stricter instruction, else route whole message to Review Queue.
- [ ] Duplicate udhaar entry (same person/amount/date within 1 minute) → warn before inserting duplicate.
- [ ] Confirmation token reused after expiry → show "link expired, ask [User] to resend."
- [ ] WhatsApp import with >5,000 lines → chunk + async job with progress indicator, not a blocking request.
- [ ] Contact has no phone number → confirmation flow disabled for that record, show explainer instead of failing silently.
