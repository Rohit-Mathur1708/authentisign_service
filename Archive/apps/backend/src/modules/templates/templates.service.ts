import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';
import { PublishTemplateDto } from './dto/publish-template.dto';
import { CreateTemplateFieldDto } from './dto/create-template-field.dto';
import { PaginationDto, buildPaginationMeta } from '../../common/dto/pagination.dto';
import { AuditAction } from '@signdoc/shared';

@Injectable()
export class TemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, userId: string, dto: CreateTemplateDto) {
    const result = await this.prisma.$transaction(async (tx) => {
      const template = await tx.template.create({
        data: {
          tenantId,
          name: dto.name,
          description: dto.description,
          createdById: userId,
        },
      });

      await tx.templateVersion.create({
        data: {
          templateId: template.id,
          documentAssetId: dto.documentAssetId,
          version: 1,
        },
      });

      return this.findById(tenantId, template.id);
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.TEMPLATE_CREATED,
        resourceType: 'template',
        resourceId: result.id,
        userId,
      },
    });

    return result;
  }

  async findAll(tenantId: string, query: PaginationDto) {
    const { page = 1, limit = 20, search, sortBy = 'createdAt', sortOrder = 'desc' } = query;
    const skip = (page - 1) * limit;

    const where: any = {
      tenantId,
      deletedAt: null,
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.template.findMany({
        where,
        include: {
          versions: { orderBy: { version: 'desc' }, take: 1 },
          createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.template.count({ where }),
    ]);

    return { data, meta: buildPaginationMeta(total, page, limit) };
  }

  async findById(tenantId: string, templateId: string) {
    const template = await this.prisma.template.findFirst({
      where: { id: templateId, tenantId, deletedAt: null },
      include: {
        versions: {
          orderBy: { version: 'desc' },
          include: { fields: { orderBy: { tabOrder: 'asc' } }, documentAsset: true },
        },
        createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });

    if (!template) {
      throw new NotFoundException('Template not found');
    }

    return template;
  }

  async update(tenantId: string, templateId: string, dto: UpdateTemplateDto) {
    await this.findById(tenantId, templateId);

    return this.prisma.template.update({
      where: { id: templateId },
      data: dto,
      include: {
        versions: { orderBy: { version: 'desc' }, take: 1 },
        createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });
  }

  async publish(tenantId: string, templateId: string, dto: PublishTemplateDto) {
    const template = await this.findById(tenantId, templateId);
    const latestVersion = template.versions[0];

    if (!latestVersion) {
      throw new BadRequestException('Template has no versions');
    }

    await this.prisma.$transaction(async (tx) => {
      // Unpublish all previous versions
      await tx.templateVersion.updateMany({
        where: { templateId },
        data: { isPublished: false },
      });

      // Publish latest version
      await tx.templateVersion.update({
        where: { id: latestVersion.id },
        data: {
          isPublished: true,
          publishedAt: new Date(),
          changeNote: dto.changeNote,
        },
      });

      await tx.template.update({
        where: { id: templateId },
        data: { status: 'PUBLISHED' },
      });
    });

    const result = await this.findById(tenantId, templateId);

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.TEMPLATE_PUBLISHED,
        resourceType: 'template',
        resourceId: templateId,
      },
    });

    return result;
  }

  async archive(tenantId: string, templateId: string) {
    await this.findById(tenantId, templateId);

    const result = await this.prisma.template.update({
      where: { id: templateId },
      data: { status: 'ARCHIVED' },
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.TEMPLATE_ARCHIVED,
        resourceType: 'template',
        resourceId: templateId,
      },
    });

    return result;
  }

  async clone(tenantId: string, templateId: string, userId: string) {
    const source = await this.findById(tenantId, templateId);
    const latestVersion = source.versions[0];

    const result = await this.prisma.$transaction(async (tx) => {
      const newTemplate = await tx.template.create({
        data: {
          tenantId,
          name: `${source.name} (Copy)`,
          description: source.description,
          createdById: userId,
        },
      });

      if (latestVersion) {
        const newVersion = await tx.templateVersion.create({
          data: {
            templateId: newTemplate.id,
            documentAssetId: latestVersion.documentAssetId,
            version: 1,
            renderingMode: latestVersion.renderingMode,
          },
        });

        if (latestVersion.fields.length > 0) {
          await tx.templateField.createMany({
            data: latestVersion.fields.map((field) => ({
              templateVersionId: newVersion.id,
              pageNumber: field.pageNumber,
              fieldType: field.fieldType,
              label: field.label,
              recipientRole: field.recipientRole,
              required: field.required,
              x: field.x,
              y: field.y,
              width: field.width,
              height: field.height,
              normalizedX: field.normalizedX,
              normalizedY: field.normalizedY,
              normalizedWidth: field.normalizedWidth,
              normalizedHeight: field.normalizedHeight,
              defaultValue: field.defaultValue,
              placeholder: field.placeholder,
              validationRules: field.validationRules as any,
              tabOrder: field.tabOrder,
            })),
          });
        }
      }

      return this.findById(tenantId, newTemplate.id);
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.TEMPLATE_CLONED,
        resourceType: 'template',
        resourceId: result.id,
        userId,
      },
    });

    return result;
  }

  async addVersion(tenantId: string, templateId: string, documentAssetId: string) {
    const template = await this.findById(tenantId, templateId);
    const latestVersion = template.versions[0];
    const nextVersion = latestVersion ? latestVersion.version + 1 : 1;

    const version = await this.prisma.templateVersion.create({
      data: {
        templateId,
        documentAssetId,
        version: nextVersion,
      },
      include: { fields: true, documentAsset: true },
    });

    return version;
  }

  async getVersions(tenantId: string, templateId: string) {
    await this.findById(tenantId, templateId);

    return this.prisma.templateVersion.findMany({
      where: { templateId },
      include: { documentAsset: true },
      orderBy: { version: 'desc' },
    });
  }

  async getVersion(tenantId: string, templateId: string, versionId: string) {
    await this.findById(tenantId, templateId);

    const version = await this.prisma.templateVersion.findFirst({
      where: { id: versionId, templateId },
      include: { fields: { orderBy: { tabOrder: 'asc' } }, documentAsset: true },
    });

    if (!version) {
      throw new NotFoundException('Template version not found');
    }

    return version;
  }

  async addFieldsToVersion(
    tenantId: string,
    templateId: string,
    versionId: string,
    fields: CreateTemplateFieldDto[],
  ) {
    await this.getVersion(tenantId, templateId, versionId);

    await this.prisma.templateField.createMany({
      data: fields.map((field) => ({
        templateVersionId: versionId,
        ...field,
        fieldType: field.fieldType as any,
      })),
    });

    return this.getVersion(tenantId, templateId, versionId);
  }
}
