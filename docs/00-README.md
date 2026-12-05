# ChatTally — Documentation Index

Reference set for the coding agent. Read in this order:

1. **`01-HLD.md`** — High-Level Design: system context, architecture, data flows (Mermaid diagrams), tech stack, security posture.
2. **`02-LLD.md`** — Low-Level Design: DB schema (ER diagram), component breakdown, LLM extraction contract, API endpoints, frontend component map, status enums, error handling.
3. **`03-theme-design.md`** — Theme & Design System: colors, typography, logo, component styling, microcopy/tone.

## Project Snapshot

- **Name:** ChatTally (formerly "Munshi")
- **Pitch:** "Just say it. ChatTally keeps the tally."
- **Core idea:** chat with your own AI agent (not a messenger) → it extracts udhaar, promises, and expenses into structured tabs, every item linked back to its source message.
- **Standout features:** borrower two-sided confirmation via shareable link, WhatsApp chat import, "Did I get this right?" review cards, trust-by-design (Undo + source links).
- **Explicitly not:** a WhatsApp competitor, a merchant POS system, end-to-end encrypted.

All Mermaid diagrams render natively on GitHub, GitLab, Obsidian, and most modern markdown viewers — paste directly into your repo's `/docs` folder.
