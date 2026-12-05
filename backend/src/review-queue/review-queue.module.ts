import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ReviewQueueController } from './review-queue.controller';

@Module({
  controllers: [ReviewQueueController],
  providers: [PrismaService],
})
export class ReviewQueueModule {}
