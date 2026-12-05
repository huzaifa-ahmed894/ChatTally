# ChatTally — High-Level Design (HLD)

**Project:** ChatTally — personal AI hisaab/udhaar assistant
**Audience:** Engineering / coding agent reference
**Status:** Draft v1

---

## 1. One-line Summary

A "message yourself" chat app where a user types or voice-notes in Roman Urdu/Urdu/English, and an AI agent extracts structured data into separate tabs (Udhaar, Promises & Tasks, Expenses, +1 auto-suggested tab), with every item traceable back to the original message, a borrower-confirmation flow, and a WhatsApp chat import feature.

---

## 2. Goals & Non-Goals

### Goals
- Single-user chat interface that feels like "Message Yourself" on WhatsApp.
- Real-time extraction of structured entities (person, amount, date, promise, item) from free-text/voice.
- Separate structured tabs auto-populated from chat, each item linking back to source message.
- Borrower-side confirmation via a shareable link (no app install needed for the borrower).
- WhatsApp `.txt` chat import → bulk-generate historical udhaar/promise records.
- Trust mechanisms: Undo, Review Inbox for low-confidence extractions.

### Non-Goals (v1)
- Not a full messenger (no contacts sync, no real-time P2P chat between two app users).
- Not a merchant POS / inventory / invoicing system.
- No payment processing (no actual money movement).
- No claim of end-to-end encryption.

---

## 3. System Context Diagram

```mermaid
flowchart LR
    U[User<br/>Mobile/Web App] -->|text / voice note| APP[ChatTally App]
    APP -->|API calls| BE[ChatTally Backend]
    BE -->|LLM extraction request| LLM[Claude API<br/>entity extraction]
    BE -->|store structured data| DB[(Database)]
    BE -->|send confirmation link| MSG[Messaging Gateway<br/>Twilio/Telegram]
    MSG -->|SMS/WhatsApp/Telegram link| BORROWER[Borrower<br/>no app required]
    BORROWER -->|taps YES/NO| WEB[Public Confirmation<br/>Web Page]
    WEB --> BE
    BE -->|reminder jobs| SCHED[Scheduler/Cron<br/>Promise due-date jobs]
    SCHED --> MSG
```

---

## 4. High-Level Architecture

```mermaid
flowchart TB
    subgraph Client["Client Layer"]
        MOB[Mobile App / PWA]
        WEBC[Web Client]
    end

    subgraph Gateway["API Gateway"]
        GW[REST/GraphQL API<br/>Auth middleware]
    end

    subgraph Core["Core Services"]
        CHAT[Chat Service<br/>message ingestion]
        EXTRACT[Extraction Service<br/>LLM orchestration]
        TABS[Tab Service<br/>Udhaar / Promises / Expenses]
        CONFIRM[Confirmation Service<br/>link gen + public endpoint]
        IMPORT[WhatsApp Import Service]
        NOTIFY[Notification Service<br/>reminders, escalation]
        REVIEW[Review Inbox Service]
    end

    subgraph AI["AI Layer"]
        STT[Speech-to-Text<br/>voice notes]
        NER[Entity Extraction<br/>Claude API - structured JSON]
        TONE[Tone/Relationship Engine]
        PREDICT[Repayment Prediction<br/>v2]
    end

    subgraph Data["Data Layer"]
        PG[(Primary DB<br/>Postgres)]
        BLOB[(Object Storage<br/>voice notes, imports)]
        CACHE[(Cache<br/>Redis - sessions, rate limit)]
    end

    subgraph External["External Services"]
        TWILIO[Twilio WhatsApp/SMS]
        TG[Telegram Bot API]
    end

    MOB --> GW
    WEBC --> GW
    GW --> CHAT
    CHAT --> STT
    CHAT --> EXTRACT
    EXTRACT --> NER
    NER --> TONE
    EXTRACT --> TABS
    EXTRACT --> REVIEW
    TABS --> PG
    CHAT --> PG
    CHAT --> BLOB
    IMPORT --> EXTRACT
    IMPORT --> BLOB
    TABS --> CONFIRM
    CONFIRM --> TWILIO
    CONFIRM --> TG
    CONFIRM --> PG
    NOTIFY --> TWILIO
    NOTIFY --> TG
    NOTIFY --> PG
    GW --> CACHE
```

---

## 5. Key Data Flows

### 5.1 Message → Structured Tab Item

```mermaid
sequenceDiagram
    actor User
    participant App as ChatTally App
    participant API as Backend API
    participant STT as Speech-to-Text
    participant LLM as Extraction (Claude)
    participant DB as Database
    participant Review as Review Inbox

    User->>App: Sends text or voice note
    alt is voice note
        App->>API: upload audio
        API->>STT: transcribe
        STT-->>API: transcript (Roman Urdu/Urdu/English)
    end
    API->>LLM: raw text + context (recent people, tabs)
    LLM-->>API: structured JSON {type, person, amount, date, confidence}
    API->>DB: save raw message (immutable)
    alt confidence >= threshold
        API->>DB: insert into relevant tab, link to message_id
        API-->>App: show item in tab instantly
    else confidence < threshold
        API->>Review: queue "Did I get this right?" card
        Review-->>App: show inline confirm/edit card
        User->>Review: confirms or edits
        Review->>DB: insert corrected item
    end
```

### 5.2 Borrower Confirmation

```mermaid
sequenceDiagram
    actor User
    participant App
    participant API
    participant MSG as Messaging Gateway
    actor Borrower

    User->>App: Logs "Ali ne 500 udhaar liya"
    App->>API: create udhaar record (status=unconfirmed)
    API->>MSG: send link to Ali's number (if provided)
    MSG->>Borrower: "Confirm: Rs 500 on 3 Dec? [YES] [NO]"
    Borrower->>MSG: taps YES
    MSG->>API: webhook callback
    API->>API: mark record status=confirmed (mutual)
    API-->>App: update Udhaar tab (badge: Confirmed ✅)
```

### 5.3 Promise Tracking & Reminders

```mermaid
sequenceDiagram
    actor Borrower
    participant MSG as Messaging Gateway
    participant API
    participant LLM as Extraction
    participant Sched as Scheduler
    actor User

    Borrower->>MSG: replies "agle hafte de dunga"
    MSG->>API: incoming reply webhook
    API->>LLM: parse relative date + intent
    LLM-->>API: {promise_date: +7d, status: pending}
    API->>API: save Promise, link to Udhaar record
    Sched->>API: daily cron checks due promises
    API->>MSG: send reminder (tone based on relationship + escalation step)
    MSG->>Borrower: polite reminder
    API-->>User: notify "Ali's promise is due today"
```

### 5.4 WhatsApp Chat Import

```mermaid
flowchart LR
    A[User exports WhatsApp chat .txt] --> B[Upload to ChatTally]
    B --> C[Parser: split by message/sender/timestamp]
    C --> D[Batch through Extraction Service]
    D --> E{Confidence check per item}
    E -->|high| F[Auto-insert into tabs]
    E -->|low| G[Review Inbox queue]
    F --> H[Summary screen:<br/>'Here is everyone who owes you']
    G --> H
```

---

## 6. Tabs / Modules Overview

| Tab | Fields | Source |
|---|---|---|
| Udhaar | person, amount, direction (owe/owed), date, status (unconfirmed/confirmed/settled), source_message_id | chat, voice, import |
| Promises & Tasks | person (optional), description, due_date, status, linked_udhaar_id | chat, reply parsing |
| Expenses | item, amount, date, category (optional) | chat, voice |
| Auto-suggested tab | pattern-defined (e.g. BC/Kameti) | detected from repeated structure |

---

## 7. Tech Stack (proposed)

| Layer | Choice | Notes |
|---|---|---|
| Client | React Native (or PWA) | single codebase mobile+web |
| Backend | Node.js (NestJS/Express) or Python (FastAPI) | REST/GraphQL API |
| DB | PostgreSQL | relational, good for structured tabs |
| Object storage | S3-compatible | voice notes, imported chat files |
| Cache/session | Redis | |
| AI | Claude API (extraction + structured JSON output) | see LLD §3 |
| Speech-to-text | Whisper API or cloud STT with Urdu support | |
| Messaging | Twilio WhatsApp Sandbox (demo) / Telegram Bot API (zero-setup demo) | official WhatsApp Business API needs approval |
| Scheduler | cron / BullMQ (Node) or Celery beat (Python) | reminder jobs |
| Hosting | Render/Railway/Fly.io for demo; AWS/GCP for scale | |

---

## 8. Security & Privacy Posture

- No end-to-end encryption claim — the agent must read text to extract data; server sees plaintext. This is disclosed openly in-app.
- The agent only reads what is sent to it (consent-based), never external chats, except explicit WhatsApp import uploads.
- HTTPS everywhere, hashed passwords (bcrypt/argon2), encryption at rest for DB and object storage.
- Row-level access control: each user can only access their own data.
- Imported WhatsApp chats containing other people's names/numbers are flagged — show a one-time notice about storing third-party data.

---

## 9. Non-Functional Requirements

- Extraction latency target: < 3s for text, < 8s for voice (including STT).
- Review Inbox false-negative tolerance: prefer flagging borderline items over silently misfiling.
- All writes to tabs must retain `source_message_id` for traceability (never orphan an item from its message).
- Soft-delete / Undo window of at least 10 seconds after any auto-insert.

---

## 10. Open Items / v2 Backlog

- Repayment prediction / trust score (feature #5 from brainstorm).
- Business/shopkeeper mode.
- Multi-language UI (Urdu script toggle).
- Push notifications via native app instead of SMS/Telegram only.
