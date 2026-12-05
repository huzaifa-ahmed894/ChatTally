import {
  BadRequestException,
  Body,
  Controller,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface ConfirmReviewDto {
  type?: 'udhaar' | 'promise' | 'expense';
  person?: string | null;
  amount?: number | null;
  direction?: 'lent' | 'borrowed' | null;
  description?: string | null;
  date_resolved?: string | null;
}

@Controller('review-queue')
export class ReviewQueueController {
  constructor(private readonly prisma: PrismaService) {}

  @Post(':id/confirm')
  async confirm(@Param('id') id: string, @Body() body: ConfirmReviewDto) {
    const item = await this.prisma.reviewQueue.findUnique({
      where: { id },
      include: { sourceMessage: true },
    });

    if (!item) {
      throw new NotFoundException(`Review item ${id} not found`);
    }
    if (item.status !== 'pending') {
      throw new BadRequestException(`Review item ${id} is already ${item.status}`);
    }

    const proposed = (item.proposedExtraction ?? {}) as Record<string, unknown>;
    const type = (body.type ?? proposed.type ?? 'udhaar') as string;
    const person =
      body.person !== undefined
        ? body.person
        : (proposed.person as string | null) ?? null;
    const amount =
      body.amount !== undefined
        ? body.amount
        : (proposed.amount as number | null) ?? null;
    const direction =
      body.direction !== undefined
        ? body.direction
        : (proposed.direction as 'lent' | 'borrowed' | null) ?? 'lent';
    const description =
      body.description !== undefined
        ? body.description
        : (proposed.description as string | null) ?? null;
    const dateResolved =
      body.date_resolved !== undefined
        ? body.date_resolved
        : (proposed.date_resolved as string | null) ?? null;

    const wasEdited = Object.keys(body ?? {}).length > 0;
    let createdRecord: { type: string; id: string } | null = null;

    if (type === 'udhaar') {
      if (!person || amount === null) {
        throw new BadRequestException(
          'person and amount are required to confirm an udhaar item',
        );
      }
      const contact = await this.findOrCreateContact(item.userId, person);
      const record = await this.prisma.udhaarRecord.create({
        data: {
          userId: item.userId,
          contactId: contact.id,
          sourceMessageId: item.sourceMessageId,
          amount: new Prisma.Decimal(amount),
          direction: direction === 'borrowed' ? 'borrowed' : 'lent',
          txnDate: dateResolved
            ? new Date(dateResolved)
            : item.sourceMessage.createdAt,
          status: 'unconfirmed',
        },
      });
      createdRecord = { type: 'udhaar', id: record.id };
    } else if (type === 'expense') {
      if (amount === null) {
        throw new BadRequestException(
          'amount is required to confirm an expense item',
        );
      }
      const expense = await this.prisma.expense.create({
        data: {
          userId: item.userId,
          sourceMessageId: item.sourceMessageId,
          item: description ?? item.sourceMessage.rawText.slice(0, 80),
          amount: new Prisma.Decimal(amount),
          txnDate: dateResolved
            ? new Date(dateResolved)
            : item.sourceMessage.createdAt,
        },
      });
      createdRecord = { type: 'expense', id: expense.id };
    } else if (type === 'promise') {
      const contact = person
        ? await this.findOrCreateContact(item.userId, person)
        : null;
      const promise = await this.prisma.promise.create({
        data: {
          userId: item.userId,
          contactId: contact?.id ?? null,
          sourceMessageId: item.sourceMessageId,
          description: description ?? item.sourceMessage.rawText,
          dueDate: dateResolved
            ? new Date(dateResolved)
            : item.sourceMessage.createdAt,
          status: 'pending',
        },
      });
      createdRecord = { type: 'promise', id: promise.id };
    }

    const updated = await this.prisma.reviewQueue.update({
      where: { id },
      data: { status: wasEdited ? 'edited' : 'confirmed' },
    });

    return { reviewItem: updated, created: createdRecord };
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
