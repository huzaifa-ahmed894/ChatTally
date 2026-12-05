import { BadRequestException, Body, Controller, Inject, Post } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { EXTRACTION_CLIENT } from '../extraction/extraction.module';
import { ExtractionClient } from '../extraction/extraction.types';
import { PrismaService } from '../prisma/prisma.service';

interface CreateMessageDto {
  text?: string;
  rawText?: string;
  userId?: string;
}

@Controller('messages')
export class MessagesController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(EXTRACTION_CLIENT)
    private readonly extractionClient: ExtractionClient,
  ) {}

  @Post()
  async create(@Body() body: CreateMessageDto) {
    const rawText = (body.rawText ?? body.text ?? '').trim();
    if (!rawText) {
      throw new BadRequestException('text (or rawText) is required');
    }

    const userId = await this.resolveUserId(body.userId);

    const message = await this.prisma.message.create({
      data: {
        userId,
        rawText,
        inputType: 'text',
      },
    });

    const recentContacts = await this.prisma.contact.findMany({
      where: { userId },
      select: { name: true },
      take: 20,
    });

    const extraction = await this.extractionClient.extract({
      rawText,
      messageTimestamp: message.createdAt.toISOString(),
      recentContacts: recentContacts.map((c) => c.name),
    });

    const created: Array<{ type: string; id: string }> = [];
    const queued: Array<{ id: string; confidence: number }> = [];

    for (const entity of extraction.entities) {
      if (
        entity.confidence >= 0.7 &&
        entity.type === 'udhaar' &&
        entity.person &&
        entity.amount !== null
      ) {
        const contact = await this.findOrCreateContact(userId, entity.person);
        const record = await this.prisma.udhaarRecord.create({
          data: {
            userId,
            contactId: contact.id,
            sourceMessageId: message.id,
            amount: new Prisma.Decimal(entity.amount),
            direction: entity.direction === 'borrowed' ? 'borrowed' : 'lent',
            txnDate: entity.date_resolved
              ? new Date(entity.date_resolved)
              : message.createdAt,
            status: 'unconfirmed',
          },
        });
        created.push({ type: 'udhaar', id: record.id });
      } else if (
        entity.confidence >= 0.7 &&
        entity.type === 'promise' &&
        entity.description
      ) {
        const contact = entity.person
          ? await this.findOrCreateContact(userId, entity.person)
          : null;
        const promise = await this.prisma.promise.create({
          data: {
            userId,
            contactId: contact?.id ?? null,
            sourceMessageId: message.id,
            description: entity.description,
            dueDate: entity.date_resolved
              ? new Date(entity.date_resolved)
              : message.createdAt,
            status: 'pending',
          },
        });
        created.push({ type: 'promise', id: promise.id });
      } else if (
        entity.confidence >= 0.7 &&
        entity.type === 'expense' &&
        entity.amount !== null
      ) {
        const expense = await this.prisma.expense.create({
          data: {
            userId,
            sourceMessageId: message.id,
            item: entity.description ?? rawText.slice(0, 80),
            amount: new Prisma.Decimal(entity.amount),
            txnDate: entity.date_resolved
              ? new Date(entity.date_resolved)
              : message.createdAt,
          },
        });
        created.push({ type: 'expense', id: expense.id });
      } else {
        const review = await this.prisma.reviewQueue.create({
          data: {
            userId,
            sourceMessageId: message.id,
            proposedExtraction: entity as unknown as Prisma.InputJsonValue,
            confidence: entity.confidence,
            status: 'pending',
          },
        });
        queued.push({ id: review.id, confidence: review.confidence });
      }
    }

    return {
      message,
      provider: extraction.provider,
      entities: extraction.entities,
      created,
      queued,
    };
  }

  private async resolveUserId(userId?: string): Promise<string> {
    if (userId) {
      return userId;
    }
    const existing = await this.prisma.user.findFirst({
      orderBy: { createdAt: 'asc' },
    });
    if (existing) {
      return existing.id;
    }
    const demo = await this.prisma.user.create({
      data: {
        phone: '+923000000000',
        name: 'Demo User',
        passwordHash: 'demo-not-for-prod',
      },
    });
    return demo.id;
  }

  private async findOrCreateContact(userId: string, name: string) {
    const existing = await this.prisma.contact.findFirst({
      where: { userId, name: { equals: name, mode: 'insensitive' } },
    });
    if (existing) {
      return existing;
    }
    return this.prisma.contact.create({
      data: { userId, name },
    });
  }
}
