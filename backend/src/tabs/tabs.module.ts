import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TabsController } from './tabs.controller';

@Module({
  controllers: [TabsController],
  providers: [PrismaService],
})
export class TabsModule {}
