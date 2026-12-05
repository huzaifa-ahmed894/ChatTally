import { Injectable, Logger } from '@nestjs/common';
import {
  ExtractionClient,
  ExtractionInput,
  ExtractionResult,
  isRateLimitOrQuotaError,
} from './extraction.types';
import { GeminiExtractionClient } from './gemini-extraction.client';
import { GroqExtractionClient } from './groq-extraction.client';

/**
 * Primary-with-fallback ExtractionClient:
 * Uses Gemini by default and retries with Groq on 429 / quota errors.
 */
@Injectable()
export class FallbackExtractionClient implements ExtractionClient {
  private readonly logger = new Logger(FallbackExtractionClient.name);

  constructor(
    private readonly primary: GeminiExtractionClient,
    private readonly fallback: GroqExtractionClient,
  ) {}

  async extract(input: ExtractionInput): Promise<ExtractionResult> {
    try {
      return await this.primary.extract(input);
    } catch (err) {
      this.logger.warn(
        `Gemini extraction failed; falling back to Groq: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
      return await this.fallback.extract(input);
    }
  }
}
