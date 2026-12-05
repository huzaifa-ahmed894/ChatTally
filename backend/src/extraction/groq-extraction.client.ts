import { Injectable } from '@nestjs/common';
import {
  buildExtractionUserPrompt,
  EXTRACTION_SYSTEM_PROMPT,
  normalizeEntities,
} from './extraction.prompt';
import {
  ExtractionClient,
  ExtractionInput,
  ExtractionResult,
  RateLimitOrQuotaError,
} from './extraction.types';

@Injectable()
export class GroqExtractionClient implements ExtractionClient {
  private readonly apiKey = process.env.GROQ_API_KEY ?? '';
  private readonly model = process.env.GROQ_MODEL ?? 'llama-3.3-70b-versatile';

  async extract(input: ExtractionInput): Promise<ExtractionResult> {
    if (!this.apiKey) {
      throw new Error('GROQ_API_KEY is not configured');
    }

    const response = await fetch(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: EXTRACTION_SYSTEM_PROMPT },
            { role: 'user', content: buildExtractionUserPrompt(input) },
          ],
        }),
      },
    );

    if (!response.ok) {
      const errorBody = await response.text();
      if (
        response.status === 429 ||
        errorBody.toLowerCase().includes('quota') ||
        errorBody.toLowerCase().includes('rate limit')
      ) {
        throw new RateLimitOrQuotaError(
          'groq',
          response.status,
          `Groq rate limit/quota error (${response.status}): ${errorBody}`,
        );
      }
      throw new Error(`Groq API error (${response.status}): ${errorBody}`);
    }

    const data = (await response.json()) as {
      choices?: Array<{
        message?: { content?: string };
      }>;
    };

    const rawText =
      data.choices?.[0]?.message?.content ?? '{"entities":[]}';

    return {
      entities: normalizeEntities(rawText),
      provider: 'groq',
    };
  }
}
