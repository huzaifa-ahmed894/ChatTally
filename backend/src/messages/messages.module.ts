import { Module } from '@nestjs/common';
import { ExtractionModule } from '../extraction/extraction.module';
import { PrismaService } from '../prisma/prisma.service';
import { MessagesController } from './messages.controller';

@Module({
  imports: [ExtractionModule],
  controllers: [MessagesController],
  providers: [PrismaService],
})
export class MessagesModule {}
