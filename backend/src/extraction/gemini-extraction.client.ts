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
export class GeminiExtractionClient implements ExtractionClient {
  private readonly apiKey = process.env.GEMINI_API_KEY ?? '';
  private readonly model = process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite';

  async extract(input: ExtractionInput): Promise<ExtractionResult> {
    if (!this.apiKey) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: EXTRACTION_SYSTEM_PROMPT }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: buildExtractionUserPrompt(input) }],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      if (
        response.status === 429 ||
        errorBody.toLowerCase().includes('quota') ||
        errorBody.toLowerCase().includes('resource_exhausted')
      ) {
        throw new RateLimitOrQuotaError(
          'gemini',
          response.status,
          `Gemini rate limit/quota error (${response.status}): ${errorBody}`,
        );
      }
      throw new Error(`Gemini API error (${response.status}): ${errorBody}`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText =
      data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{"entities":[]}';

    return {
      entities: normalizeEntities(rawText),
      provider: 'gemini',
    };
  }
}
