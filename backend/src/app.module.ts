import { Module } from '@nestjs/common';
import { ExtractionModule } from './extraction/extraction.module';
import { HealthController } from './health/health.controller';
import { MessagesModule } from './messages/messages.module';
import { PrismaService } from './prisma/prisma.service';
import { ReviewQueueModule } from './review-queue/review-queue.module';
import { TabsModule } from './tabs/tabs.module';

@Module({
  imports: [ExtractionModule, MessagesModule, TabsModule, ReviewQueueModule],
  controllers: [HealthController],
  providers: [PrismaService],
})
export class AppModule {}
