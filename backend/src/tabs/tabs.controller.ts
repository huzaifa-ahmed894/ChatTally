import { Controller, Get, Query } from '@nestjs/common';
import { UdhaarStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Controller('tabs')
export class TabsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('udhaar')
  async listUdhaar(
    @Query('contact') contact?: string,
    @Query('status') status?: UdhaarStatus,
  ) {
    return this.prisma.udhaarRecord.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(contact
          ? {
              contact: {
                name: { contains: contact, mode: 'insensitive' },
              },
            }
          : {}),
      },
      include: {
        contact: true,
        sourceMessage: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
