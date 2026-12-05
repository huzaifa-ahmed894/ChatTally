# ChatTally — Theme & Design System

**Concept:** A modern digital *bahi-khata* (ledger book) — warm, calm, trustworthy. Not a bank app. Not a WhatsApp clone.

---

## 1. Brand Positioning

**Tagline:** "Just say it. ChatTally keeps the tally."

**Voice:** Polite and brief, like a respectful clerk.
> Example: "Ji, likh liya: Ali, Rs 500."

**Target users (v1):** students, young professionals, freelancers — easy to reach, likely to spread the app when borrowers open confirmation links.

---

## 2. Color Palette

| Role | Name | Hex | Usage |
|---|---|---|---|
| Background | Paper Cream | `#FAF6EE` | app background, cards |
| Primary text | Ink | `#1F2430` | body text, headings |
| Trust / money-positive | Deep Green | `#0F6B5C` | "Milna hai" (owed to you), confirmations, success states |
| Caution / money-negative | Terracotta | `#B5452F` | "Dena hai" (you owe), overdue |
| Accent / reminders | Marigold | `#E0A526` | reminders, due-soon badges, highlights |

**Rule:** Never rely on color alone — always label amounts explicitly ("Milna hai" / "Dena hai") alongside color coding, for accessibility and clarity.

### Suggested extended tokens

```css
:root {
  --color-bg: #FAF6EE;
  --color-ink: #1F2430;
  --color-trust-green: #0F6B5C;
  --color-caution-terracotta: #B5452F;
  --color-accent-marigold: #E0A526;
  --color-surface: #FFFFFF;
  --color-border-faint: #E4DCC8; /* faint ruled-line color */
}

@media (prefers-color-scheme: dark) {
  :root {
    --color-bg: #2A2621;       /* warm charcoal, not pure black */
    --color-ink: #F3EFE6;
    --color-trust-green: #1C8A74;
    --color-caution-terracotta: #D1664A;
    --color-accent-marigold: #F0B93E;
    --color-surface: #342F29;
    --color-border-faint: #4A4337;
  }
}
```

---

## 3. Typography

| Use | Font | Notes |
|---|---|---|
| UI / Latin / Roman Urdu text | A friendly, rounded sans (e.g. Inter, Nunito Sans, or similar) | warm, approachable, not corporate |
| Amounts / numbers | Same sans with **tabular (monospaced) numerals** | so amounts align in lists |
| Urdu script (when shown) | Noto Nastaliq Urdu or Noto Naskh Arabic | Nastaliq for a more traditional khata feel, Naskh for better small-size legibility in dense lists |

---

## 4. Logo Concept

- Tally marks — four vertical strokes plus one diagonal strike (the classic "5" counting mark) — placed inside a rounded chat-bubble shape.
- Communicates both "counting/ledger" and "chat" in one mark.
- Should work as a monochrome app icon (ink-on-cream and cream-on-green variants).

---

## 5. Visual Details / Texture

- **Faint ruled lines** on cards (like notebook paper) using `--color-border-faint` — subtle, not heavy gridlines.
- **Tally-mark loaders**: loading state draws tally strokes one at a time instead of a generic spinner.
- **Empty states**: illustrated with a tally/khata motif (e.g. a blank page with faint ruled lines and a pencil icon) rather than generic empty-box illustrations.
- **Dark mode**: warm charcoal (`#2A2621`), not pure black — keeps the "paper" feeling at night.

---

## 6. Component Styling Guidelines

### Udhaar Card
- Background: `--color-surface` with faint ruled-line border.
- Amount color: Deep Green if "Milna hai" (owed to you), Terracotta if "Dena hai" (you owe) — **plus the text label itself, always**.
- Confirmation badge: small pill, green check for confirmed, muted gray for unconfirmed, never red (unconfirmed isn't a failure state).

### Promise Card
- Due-soon: Marigold left-border accent.
- Overdue: Terracotta left-border accent + subtle bold on due date.
- Kept: Deep Green checkmark + small "promise kept" tally increment animation (optional, lightweight).

### Review ("Did I get this right?") Card
- Visually distinct from confirmed items — dashed border instead of solid, to signal "not yet committed."
- Primary action: one-tap Confirm (big, Deep Green). Secondary: Edit (ink-colored text link). Tertiary: Reject (small, muted).

### Chat Bubbles
- User's own messages: Paper Cream bubble, ink text (since this is "message yourself," there's no second-party bubble color needed).
- System/agent responses (confirmations, "Ji, likh liya..."): subtly tinted bubble (pale green tint) to distinguish agent acknowledgment from the user's own words.

---

## 7. Tone & Microcopy Examples

| Situation | Microcopy |
|---|---|
| Successful log | "Ji, likh liya: Ali, Rs 500." |
| Low-confidence | "Yeh theek hai? [message excerpt]" |
| Reminder (gentle) | "Ali bhai, yaad dilana tha — Rs 500 ka zikr tha." |
| Reminder (firm) | "Ali bhai, agle hafte wala wada abhi tak poora nahi hua — koi update?" |
| Confirmation request to borrower | "Confirm: Rs 500 on 3 Dec se Ali? Reply YES." |
| Security disclosure (onboarding) | "Hum encryption ka jhoota dawa nahi karte — AI ko parhna padta hai taake yeh kaam kare. Aapka data sirf aap tak mehdood hai." |

---

## 8. Accessibility Notes

- Minimum contrast ratio 4.5:1 for body text against background in both light/dark themes (verify Terracotta-on-cream and Marigold-on-cream pass WCAG AA for text; use darker shade for text-on-light if needed, reserve brighter marigold for accents/backgrounds only).
- Always pair color with text label and/or icon (never color-only status indication).
- Tabular numerals for all amount displays to aid scanning/comparison.
