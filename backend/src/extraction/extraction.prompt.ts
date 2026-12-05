import {
  EntityType,
  ExtractedEntity,
  ExtractionInput,
  UdhaarDirection,
} from './extraction.types';

export const EXTRACTION_SYSTEM_PROMPT = `You are an entity extractor for a personal hisaab app (ChatTally).
Given a message in Roman Urdu, Urdu, or English, return ONLY a JSON object matching the schema below. Do not include any other text.

Schema:
{
  "entities": [
    {
      "type": "udhaar | promise | expense | unknown",
      "person": "string|null",
      "amount": "number|null",
      "direction": "lent|borrowed|null",
      "date_relative": "string|null",
      "date_resolved": "ISO-8601 date (YYYY-MM-DD)|null",
      "description": "string|null",
      "confidence": "float 0-1"
    }
  ]
}

Rules:
- Resolve relative dates ("agle hafte", "kal", "Sunday ko") against the provided message_timestamp, storing both date_relative and date_resolved.
- If a message contains multiple entities (e.g. "Ali ne 500 liya, agle hafte dega"), split into separate entities.
- If amount is ambiguous or person is missing for udhaar, set confidence < 0.5 so it goes to the Review Queue. Never silently guess.`;

export function buildExtractionUserPrompt(input: ExtractionInput): string {
  return JSON.stringify({
    message_timestamp: input.messageTimestamp,
    recent_contacts: input.recentContacts ?? [],
    active_tabs: input.activeTabs ?? ['udhaar', 'promises', 'expenses'],
    text: input.rawText,
  });
}

const VALID_TYPES = new Set<EntityType>([
  'udhaar',
  'promise',
  'expense',
  'unknown',
]);

const VALID_DIRECTIONS = new Set<UdhaarDirection>(['lent', 'borrowed']);

/**
 * Normalizes raw LLM JSON into a validated entity list and enforces
 * consistent confidence rules across all providers.
 */
export function normalizeEntities(rawJsonText: string): ExtractedEntity[] {
  const parsed = JSON.parse(rawJsonText) as { entities?: unknown[] };
  if (!parsed || !Array.isArray(parsed.entities)) {
    return [];
  }

  return parsed.entities.map((item) => {
    const raw = (item ?? {}) as Record<string, unknown>;
    const type: EntityType = VALID_TYPES.has(raw.type as EntityType)
      ? (raw.type as EntityType)
      : 'unknown';

    const person = typeof raw.person === 'string' && raw.person.trim()
      ? raw.person.trim()
      : null;

    const amount =
      typeof raw.amount === 'number' && Number.isFinite(raw.amount)
        ? raw.amount
        : null;

    const direction: UdhaarDirection | null = VALID_DIRECTIONS.has(
      raw.direction as UdhaarDirection,
    )
      ? (raw.direction as UdhaarDirection)
      : null;

    const dateRelative =
      typeof raw.date_relative === 'string' && raw.date_relative.trim()
        ? raw.date_relative.trim()
        : null;

    const dateResolved =
      typeof raw.date_resolved === 'string' && raw.date_resolved.trim()
        ? raw.date_resolved.trim()
        : null;

    const description =
      typeof raw.description === 'string' && raw.description.trim()
        ? raw.description.trim()
        : null;

    let confidence =
      typeof raw.confidence === 'number' && Number.isFinite(raw.confidence)
        ? Math.min(1, Math.max(0, raw.confidence))
        : 0.3;

    // Enforce identical confidence guardrails regardless of provider
    if (type === 'udhaar' && (person === null || amount === null)) {
      confidence = Math.min(confidence, 0.45);
    }
    if (type === 'expense' && amount === null) {
      confidence = Math.min(confidence, 0.45);
    }

    return {
      type,
      person,
      amount,
      direction,
      date_relative: dateRelative,
      date_resolved: dateResolved,
      description,
      confidence,
    };
  });
}
