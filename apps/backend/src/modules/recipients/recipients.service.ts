import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class RecipientsService {
  constructor(private readonly prisma: PrismaService) {}

  async findByEnvelope(tenantId: string, envelopeId: string) {
    // Verify envelope belongs to tenant
    const envelope = await this.prisma.envelope.findFirst({
      where: { id: envelopeId, tenantId, deletedAt: null },
    });

    if (!envelope) {
      throw new NotFoundException('Envelope not found');
    }

    return this.prisma.envelopeRecipient.findMany({
      where: { envelopeId },
      orderBy: { routingOrder: 'asc' },
    });
  }

  async findById(tenantId: string, recipientId: string) {
    const recipient = await this.prisma.envelopeRecipient.findFirst({
      where: {
        id: recipientId,
        envelope: { tenantId, deletedAt: null },
      },
      include: {
        envelope: { select: { id: true, tenantId: true, subject: true, status: true } },
      },
    });

    if (!recipient) {
      throw new NotFoundException('Recipient not found');
    }

    return recipient;
  }

  async updateStatus(tenantId: string, recipientId: string, status: string) {
    await this.findById(tenantId, recipientId);

    return this.prisma.envelopeRecipient.update({
      where: { id: recipientId },
      data: {
        status: status as any,
        ...(status === 'COMPLETED' && { completedAt: new Date() }),
        ...(status === 'DECLINED' && { declinedAt: new Date() }),
      },
    });
  }
}
