import { Module } from '@nestjs/common';
import { ExtractionModule } from './extraction/extraction.module';
import { HealthController } from './health/health.controller';
import { MessagesModule } from './messages/messages.module';
import { PrismaService } from './prisma/prisma.service';
import { TabsModule } from './tabs/tabs.module';

@Module({
  imports: [ExtractionModule, MessagesModule, TabsModule],
  controllers: [HealthController],
  providers: [PrismaService],
})
export class AppModule {}
