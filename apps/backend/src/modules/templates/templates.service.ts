import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import {
  FieldType as PrismaFieldType,
  Prisma,
  RenderingMode as PrismaRenderingMode,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';
import { PublishTemplateDto } from './dto/publish-template.dto';
import { CreateTemplateFieldDto } from './dto/create-template-field.dto';
import { UpdateTemplateVersionConfigDto } from './dto/update-template-version-config.dto';
import { PaginationDto, buildPaginationMeta } from '../../common/dto/pagination.dto';
import { AuditAction, BodyBlock, RenderingMode } from '@signdoc/shared';
import { sanitizeBuilderHtml } from '../../common/utils/sanitize-html';
import { renderBodyBlocksToHtml } from '../../common/utils/block-renderer';

const templateVersionInclude = {
  fields: { orderBy: { tabOrder: 'asc' as const } },
  documentAsset: true,
  components: { orderBy: [{ orderIndex: 'asc' as const }, { createdAt: 'asc' as const }] },
  mergeFields: { orderBy: [{ scope: 'asc' as const }, { key: 'asc' as const }] },
};

function toRenderingMode(
  value?:
    | RenderingMode
    | CreateTemplateDto['renderingMode']
    | UpdateTemplateVersionConfigDto['renderingMode'],
): PrismaRenderingMode | undefined {
  return value as unknown as PrismaRenderingMode | undefined;
}

function toFieldType(value: CreateTemplateFieldDto['fieldType']): PrismaFieldType {
  return value as unknown as PrismaFieldType;
}

function toJsonInput(
  value?: Record<string, unknown> | Prisma.JsonValue | null,
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (value === null) {
    return Prisma.JsonNull;
  }

  return value as Prisma.InputJsonValue;
}

@Injectable()
export class TemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, userId: string, dto: CreateTemplateDto) {
    // Determine rendering mode
    const renderingMode = toRenderingMode(dto.renderingMode) ?? PrismaRenderingMode.PDF_OVERLAY;

    // Validate: PDF_OVERLAY requires documentAssetId, BUILDER does not
    if (renderingMode === PrismaRenderingMode.PDF_OVERLAY && !dto.documentAssetId) {
      throw new BadRequestException('documentAssetId is required for PDF_OVERLAY mode');
    }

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
          documentAssetId: dto.documentAssetId || null,
          version: 1,
          renderingMode,
          builderHtml: dto.builderHtml
            ? sanitizeBuilderHtml(dto.builderHtml)
            : dto.bodyBlocks?.length
              ? renderBodyBlocksToHtml(dto.bodyBlocks as unknown as BodyBlock[])
              : null,
          bodyBlocks: dto.bodyBlocks
            ? (dto.bodyBlocks as unknown as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          sourceFormat: dto.sourceFormat || null,
          headerConfig: toJsonInput(dto.headerConfig),
          footerConfig: toJsonInput(dto.footerConfig),
          layoutConfig: toJsonInput(dto.layoutConfig),
        },
      });

      const createdVersion = await tx.templateVersion.findFirstOrThrow({
        where: { templateId: template.id, version: 1 },
      });

      if (dto.components?.length) {
        await tx.templateComponent.createMany({
          data: dto.components.map((component, index) => ({
            templateVersionId: createdVersion.id,
            name: component.name,
            componentType: component.componentType,
            key: component.key,
            pageNumber: component.pageNumber,
            orderIndex: component.orderIndex ?? index,
            config: toJsonInput(component.config),
          })),
        });
      }

      if (dto.mergeFields?.length) {
        await tx.templateMergeField.createMany({
          data: dto.mergeFields.map((mergeField) => ({
            templateVersionId: createdVersion.id,
            key: mergeField.key,
            label: mergeField.label,
            scope: mergeField.scope,
            required: mergeField.required ?? false,
            sampleValue: mergeField.sampleValue,
            fallbackValue: mergeField.fallbackValue,
            config: toJsonInput(mergeField.config),
          })),
        });
      }

      return tx.template.findFirstOrThrow({
        where: { id: template.id, tenantId, deletedAt: null },
        include: {
          versions: {
            orderBy: { version: 'desc' },
            include: templateVersionInclude,
          },
          createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
      });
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
    const {
      page = 1,
      limit = 20,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      status,
    } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.TemplateWhereInput = {
      tenantId,
      deletedAt: null,
      ...(status && { status: status as Prisma.EnumTemplateStatusFilter<'Template'> }),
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
          include: templateVersionInclude,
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
            headerConfig: toJsonInput(latestVersion.headerConfig),
            footerConfig: toJsonInput(latestVersion.footerConfig),
            layoutConfig: toJsonInput(latestVersion.layoutConfig),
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
              variableKey: field.variableKey,
              validationRules: toJsonInput(field.validationRules),
              tabOrder: field.tabOrder,
            })),
          });
        }

        if (latestVersion.components.length > 0) {
          await tx.templateComponent.createMany({
            data: latestVersion.components.map((component) => ({
              templateVersionId: newVersion.id,
              name: component.name,
              componentType: component.componentType,
              key: component.key,
              pageNumber: component.pageNumber,
              orderIndex: component.orderIndex,
              config: toJsonInput(component.config),
            })),
          });
        }

        if (latestVersion.mergeFields.length > 0) {
          await tx.templateMergeField.createMany({
            data: latestVersion.mergeFields.map((mergeField) => ({
              templateVersionId: newVersion.id,
              key: mergeField.key,
              label: mergeField.label,
              scope: mergeField.scope,
              required: mergeField.required,
              sampleValue: mergeField.sampleValue,
              fallbackValue: mergeField.fallbackValue,
              config: toJsonInput(mergeField.config),
            })),
          });
        }
      }

      return tx.template.findFirstOrThrow({
        where: { id: newTemplate.id, tenantId, deletedAt: null },
        include: {
          versions: {
            orderBy: { version: 'desc' },
            include: templateVersionInclude,
          },
          createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
      });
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
        renderingMode: latestVersion?.renderingMode,
        headerConfig: toJsonInput(latestVersion?.headerConfig),
        footerConfig: toJsonInput(latestVersion?.footerConfig),
        layoutConfig: toJsonInput(latestVersion?.layoutConfig),
      },
      include: templateVersionInclude,
    });

    if (latestVersion?.components.length > 0) {
      await this.prisma.templateComponent.createMany({
        data: latestVersion.components.map((component) => ({
          templateVersionId: version.id,
          name: component.name,
          componentType: component.componentType,
          key: component.key,
          pageNumber: component.pageNumber,
          orderIndex: component.orderIndex,
          config: toJsonInput(component.config),
        })),
      });
    }

    if (latestVersion?.mergeFields.length > 0) {
      await this.prisma.templateMergeField.createMany({
        data: latestVersion.mergeFields.map((mergeField) => ({
          templateVersionId: version.id,
          key: mergeField.key,
          label: mergeField.label,
          scope: mergeField.scope,
          required: mergeField.required,
          sampleValue: mergeField.sampleValue,
          fallbackValue: mergeField.fallbackValue,
          config: toJsonInput(mergeField.config),
        })),
      });
    }

    return this.getVersion(tenantId, templateId, version.id);
  }

  async getVersions(tenantId: string, templateId: string) {
    await this.findById(tenantId, templateId);

    return this.prisma.templateVersion.findMany({
      where: { templateId },
      include: templateVersionInclude,
      orderBy: { version: 'desc' },
    });
  }

  async getVersion(tenantId: string, templateId: string, versionId: string) {
    await this.findById(tenantId, templateId);

    const version = await this.prisma.templateVersion.findFirst({
      where: { id: versionId, templateId },
      include: templateVersionInclude,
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

    // --- Variable field validation ---
    const variableFields = fields.filter((f) => f.fieldType === 'VARIABLE');

    if (variableFields.length > 10) {
      throw new BadRequestException('A template may have at most 10 variable fields');
    }

    for (const vf of variableFields) {
      if (!vf.variableKey) {
        throw new BadRequestException('variableKey is required for VARIABLE fields');
      }
    }

    const variableKeys = variableFields.map((f) => f.variableKey!);
    const uniqueKeys = new Set(variableKeys);
    if (uniqueKeys.size !== variableKeys.length) {
      throw new BadRequestException(
        'Duplicate variableKey values are not allowed within a template',
      );
    }

    // Ensure non-VARIABLE fields don't have variableKey set
    for (const f of fields) {
      if (f.fieldType !== 'VARIABLE' && f.variableKey) {
        throw new BadRequestException(
          `variableKey can only be set on VARIABLE fields (found on ${f.fieldType} field "${f.label || 'unnamed'}")`,
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.templateField.deleteMany({ where: { templateVersionId: versionId } });

      if (fields.length > 0) {
        await tx.templateField.createMany({
          data: fields.map((field) => ({
            templateVersionId: versionId,
            ...field,
            fieldType: toFieldType(field.fieldType),
            validationRules: toJsonInput(field.validationRules),
          })),
        });
      }
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.TEMPLATE_UPDATED,
        resourceType: 'template-version-fields',
        resourceId: versionId,
      },
    });

    return this.getVersion(tenantId, templateId, versionId);
  }

  async updateVersionConfig(
    tenantId: string,
    templateId: string,
    versionId: string,
    dto: UpdateTemplateVersionConfigDto,
  ) {
    await this.getVersion(tenantId, templateId, versionId);

    await this.prisma.$transaction(async (tx) => {
      await tx.templateVersion.update({
        where: { id: versionId },
        data: {
          renderingMode: toRenderingMode(dto.renderingMode),
          builderHtml:
            dto.builderHtml !== undefined
              ? sanitizeBuilderHtml(dto.builderHtml || '') || null
              : dto.bodyBlocks !== undefined && dto.bodyBlocks?.length
                ? renderBodyBlocksToHtml(dto.bodyBlocks as unknown as BodyBlock[])
                : undefined,
          bodyBlocks:
            dto.bodyBlocks !== undefined
              ? dto.bodyBlocks
                ? (dto.bodyBlocks as unknown as Prisma.InputJsonValue)
                : Prisma.JsonNull
              : undefined,
          headerConfig: toJsonInput(dto.headerConfig),
          footerConfig: toJsonInput(dto.footerConfig),
          layoutConfig: toJsonInput(dto.layoutConfig),
        },
      });

      if (dto.components) {
        await tx.templateComponent.deleteMany({ where: { templateVersionId: versionId } });

        if (dto.components.length > 0) {
          await tx.templateComponent.createMany({
            data: dto.components.map((component, index) => ({
              templateVersionId: versionId,
              name: component.name,
              componentType: component.componentType,
              key: component.key,
              pageNumber: component.pageNumber,
              orderIndex: component.orderIndex ?? index,
              config: toJsonInput(component.config),
            })),
          });
        }
      }

      if (dto.mergeFields) {
        await tx.templateMergeField.deleteMany({ where: { templateVersionId: versionId } });

        if (dto.mergeFields.length > 0) {
          await tx.templateMergeField.createMany({
            data: dto.mergeFields.map((mergeField) => ({
              templateVersionId: versionId,
              key: mergeField.key,
              label: mergeField.label,
              scope: mergeField.scope,
              required: mergeField.required ?? false,
              sampleValue: mergeField.sampleValue,
              fallbackValue: mergeField.fallbackValue,
              config: toJsonInput(mergeField.config),
            })),
          });
        }
      }
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.TEMPLATE_UPDATED,
        resourceType: 'template-version-config',
        resourceId: versionId,
      },
    });

    return this.getVersion(tenantId, templateId, versionId);
  }

  async unarchive(tenantId: string, templateId: string) {
    const template = await this.findById(tenantId, templateId);

    if (template.status !== 'ARCHIVED') {
      throw new BadRequestException('Template is not archived');
    }

    const result = await this.prisma.template.update({
      where: { id: templateId },
      data: { status: 'DRAFT' },
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.TEMPLATE_UNARCHIVED,
        resourceType: 'template',
        resourceId: templateId,
      },
    });

    return result;
  }
}
