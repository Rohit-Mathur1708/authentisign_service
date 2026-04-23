# Phase One Enterprise Foundation

This document captures the first approved enterprise expansion for Authentisign.

## Scope

Phase one adds foundational support for:

- richer tenant settings stored on the tenant record
- expanded tenant branding stored on the branding record
- template-version layout configuration
- reusable template components
- template merge-field catalogs

This phase does not implement MFA/TOTP enforcement, tenant-auth-page branding, or a complete non-PDF template designer.

## Schema Additions

### Tenant

New optional fields:

- `legalName`
- `supportEmail`
- `supportPhone`
- `websiteUrl`
- `defaultLocale`
- `defaultTimezone`
- `dateFormat`
- `emailReplyTo`

### TenantBranding

New optional fields:

- `brandName`
- `accentColor`
- `emailHeader`
- `emailBannerUrl`
- `portalTitle`
- `portalSubtitle`
- `customCss`

### TemplateVersion

New optional JSON fields:

- `headerConfig`
- `footerConfig`
- `layoutConfig`

### New Template Foundation Models

- `TemplateComponent`
- `TemplateMergeField`

### New Enums

- `TemplateComponentType`
- `MergeFieldScope`
- `RenderingMode.COMPOSITE_LAYOUT`

## API Surface

### Tenant Endpoints

Existing endpoints now accept the richer phase-one payloads:

- `PATCH /api/v1/tenants/current`
- `PATCH /api/v1/tenants/current/branding`

Tenant and branding updates now also emit `TENANT_UPDATED` audit events.

### Template Endpoints

New endpoint:

- `PATCH /api/v1/templates/:id/versions/:versionId/config`

This endpoint updates:

- `renderingMode`
- `headerConfig`
- `footerConfig`
- `layoutConfig`
- `components`
- `mergeFields`

Existing template version reads now include:

- `components`
- `mergeFields`
- `headerConfig`
- `footerConfig`
- `layoutConfig`

Template field saves now replace the existing version field set instead of appending duplicates on repeated saves.

## Frontend Coverage

### Settings

The tenant settings page now supports:

- legal name
- support contact details
- website URL
- locale/timezone/date format defaults
- reply-to email

### Branding

The branding page now supports:

- hosted logo URL
- brand name
- portal title and subtitle
- primary, secondary, and accent colors
- email banner URL
- email header and footer
- custom CSS

### Template Builder

The template builder now includes version-level controls for:

- rendering mode
- document title
- header/footer text blocks
- reusable components
- merge-field definitions

## Migration

Prisma migration created:

- `apps/backend/prisma/migrations/20260326132946_phase1_enterprise_foundation`

It was generated with `prisma migrate dev --create-only` and has not been applied automatically.

## Validation

Validated during implementation with:

- `cd packages/shared && npx tsc`
- `cd apps/backend && npx prisma generate`
- `cd apps/backend && npx nest build`
- `cd apps/backend && npx jest src/modules/tenants/tenants.service.spec.ts src/modules/templates/templates.service.spec.ts --runInBand`
- `cd apps/web && npx vite build`