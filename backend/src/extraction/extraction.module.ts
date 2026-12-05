import { Module } from '@nestjs/common';
import { FallbackExtractionClient } from './fallback-extraction.client';
import { GeminiExtractionClient } from './gemini-extraction.client';
import { GroqExtractionClient } from './groq-extraction.client';

export const EXTRACTION_CLIENT = 'EXTRACTION_CLIENT';

@Module({
  providers: [
    GeminiExtractionClient,
    GroqExtractionClient,
    FallbackExtractionClient,
    {
      provide: EXTRACTION_CLIENT,
      useExisting: FallbackExtractionClient,
    },
  ],
  exports: [EXTRACTION_CLIENT, FallbackExtractionClient],
})
export class ExtractionModule {}
