export type EntityType = 'udhaar' | 'promise' | 'expense' | 'unknown';
export type UdhaarDirection = 'lent' | 'borrowed';

export interface ExtractedEntity {
  type: EntityType;
  person: string | null;
  amount: number | null;
  direction: UdhaarDirection | null;
  date_relative: string | null;
  date_resolved: string | null;
  description: string | null;
  confidence: number;
}

export interface ExtractionResult {
  entities: ExtractedEntity[];
  provider: 'gemini' | 'groq';
}

export interface ExtractionInput {
  rawText: string;
  messageTimestamp: string;
  recentContacts?: string[];
  activeTabs?: string[];
}

export interface ExtractionClient {
  extract(input: ExtractionInput): Promise<ExtractionResult>;
}

export class RateLimitOrQuotaError extends Error {
  constructor(
    public readonly provider: string,
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = 'RateLimitOrQuotaError';
  }
}

export function isRateLimitOrQuotaError(err: unknown): boolean {
  if (err instanceof RateLimitOrQuotaError) {
    return true;
  }
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return (
      msg.includes('429') ||
      msg.includes('rate limit') ||
      msg.includes('quota') ||
      msg.includes('resource_exhausted')
    );
  }
  return false;
}
