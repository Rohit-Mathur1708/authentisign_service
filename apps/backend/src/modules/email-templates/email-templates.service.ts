import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UpsertEmailTemplateDto } from './dto/upsert-email-template.dto';
import { AuditAction } from '@signdoc/shared';

@Injectable()
export class EmailTemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(tenantId: string) {
    return this.prisma.emailTemplate.findMany({
      where: { tenantId },
      orderBy: { category: 'asc' },
    });
  }

  async findByCategory(tenantId: string, category: string) {
    const template = await this.prisma.emailTemplate.findUnique({
      where: { tenantId_category: { tenantId, category } },
    });

    if (!template) {
      throw new NotFoundException(`Email template for category "${category}" not found`);
    }

    return template;
  }

  async upsert(tenantId: string, dto: UpsertEmailTemplateDto) {
    const template = await this.prisma.emailTemplate.upsert({
      where: { tenantId_category: { tenantId, category: dto.category } },
      update: {
        subject: dto.subject,
        bodyHtml: dto.bodyHtml,
        bodyText: dto.bodyText,
        active: dto.active,
      },
      create: {
        tenantId,
        category: dto.category,
        subject: dto.subject,
        bodyHtml: dto.bodyHtml,
        bodyText: dto.bodyText,
        active: dto.active ?? true,
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.EMAIL_TEMPLATE_UPDATED,
        resourceType: 'email-template',
        resourceId: template.id,
      },
    });

    return template;
  }

  async delete(tenantId: string, category: string) {
    const existing = await this.prisma.emailTemplate.findUnique({
      where: { tenantId_category: { tenantId, category } },
    });

    if (!existing) {
      throw new NotFoundException(`Email template for category "${category}" not found`);
    }

    await this.prisma.emailTemplate.delete({
      where: { tenantId_category: { tenantId, category } },
    });

    return { deleted: true };
  }

  /**
   * Resolve the best template for a category: tenant override > system default.
   * Returns raw HTML with placeholders still present.
   */
  async resolveTemplate(
    tenantId: string,
    category: string,
  ): Promise<{ subject: string; bodyHtml: string } | null> {
    const tenantTemplate = await this.prisma.emailTemplate.findFirst({
      where: { tenantId, category, active: true },
    });

    if (tenantTemplate) {
      return { subject: tenantTemplate.subject, bodyHtml: tenantTemplate.bodyHtml };
    }

    // Fallback to default (isDefault = true, no tenantId filter)
    const defaultTemplate = await this.prisma.emailTemplate.findFirst({
      where: { category, isDefault: true, active: true },
    });

    return defaultTemplate
      ? { subject: defaultTemplate.subject, bodyHtml: defaultTemplate.bodyHtml }
      : null;
  }

  /**
   * Render template by replacing {{placeholder}} tokens with values.
   */
  renderTemplate(html: string, variables: Record<string, string>): string {
    return html.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      return variables[key] !== undefined ? variables[key] : match;
    });
  }
}
