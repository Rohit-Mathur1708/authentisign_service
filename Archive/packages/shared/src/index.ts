// ===== Enums =====

export enum TenantStatus {
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  DEACTIVATED = 'DEACTIVATED',
}

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  INVITED = 'INVITED',
  DISABLED = 'DISABLED',
}

export enum TemplateStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
}

export enum FieldType {
  SIGNATURE = 'SIGNATURE',
  INITIALS = 'INITIALS',
  DATE_SIGNED = 'DATE_SIGNED',
  FULL_NAME = 'FULL_NAME',
  EMAIL = 'EMAIL',
  COMPANY = 'COMPANY',
  TITLE = 'TITLE',
  TEXT = 'TEXT',
  MULTILINE_TEXT = 'MULTILINE_TEXT',
  CHECKBOX = 'CHECKBOX',
  RADIO = 'RADIO',
  DROPDOWN = 'DROPDOWN',
  NUMBER = 'NUMBER',
  READONLY = 'READONLY',
}

export enum EnvelopeStatus {
  DRAFT = 'DRAFT',
  SENT = 'SENT',
  DELIVERED = 'DELIVERED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  DECLINED = 'DECLINED',
  VOIDED = 'VOIDED',
  EXPIRED = 'EXPIRED',
}

export enum RecipientType {
  SIGNER = 'SIGNER',
  APPROVER = 'APPROVER',
  CC = 'CC',
  VIEWER = 'VIEWER',
}

export enum RecipientStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  DELIVERED = 'DELIVERED',
  COMPLETED = 'COMPLETED',
  DECLINED = 'DECLINED',
  VOIDED = 'VOIDED',
}

export enum AuditAction {
  USER_LOGIN = 'USER_LOGIN',
  USER_LOGOUT = 'USER_LOGOUT',
  USER_INVITED = 'USER_INVITED',
  USER_CREATED = 'USER_CREATED',
  USER_UPDATED = 'USER_UPDATED',
  USER_DISABLED = 'USER_DISABLED',
  TENANT_CREATED = 'TENANT_CREATED',
  TENANT_UPDATED = 'TENANT_UPDATED',
  TEMPLATE_CREATED = 'TEMPLATE_CREATED',
  TEMPLATE_UPDATED = 'TEMPLATE_UPDATED',
  TEMPLATE_PUBLISHED = 'TEMPLATE_PUBLISHED',
  TEMPLATE_ARCHIVED = 'TEMPLATE_ARCHIVED',
  TEMPLATE_CLONED = 'TEMPLATE_CLONED',
  ENVELOPE_CREATED = 'ENVELOPE_CREATED',
  ENVELOPE_SENT = 'ENVELOPE_SENT',
  ENVELOPE_VIEWED = 'ENVELOPE_VIEWED',
  ENVELOPE_SIGNED = 'ENVELOPE_SIGNED',
  ENVELOPE_COMPLETED = 'ENVELOPE_COMPLETED',
  ENVELOPE_DECLINED = 'ENVELOPE_DECLINED',
  ENVELOPE_VOIDED = 'ENVELOPE_VOIDED',
  ENVELOPE_EXPIRED = 'ENVELOPE_EXPIRED',
  ENVELOPE_REMINDED = 'ENVELOPE_REMINDED',
  DOCUMENT_UPLOADED = 'DOCUMENT_UPLOADED',
  DOCUMENT_DOWNLOADED = 'DOCUMENT_DOWNLOADED',
  FIELD_VALUE_SUBMITTED = 'FIELD_VALUE_SUBMITTED',
  SIGNING_SESSION_CREATED = 'SIGNING_SESSION_CREATED',
  SIGNING_SESSION_COMPLETED = 'SIGNING_SESSION_COMPLETED',
  WEBHOOK_CREATED = 'WEBHOOK_CREATED',
  WEBHOOK_DELETED = 'WEBHOOK_DELETED',
  WEBHOOK_DELIVERED = 'WEBHOOK_DELIVERED',
  WEBHOOK_FAILED = 'WEBHOOK_FAILED',
  API_KEY_CREATED = 'API_KEY_CREATED',
  API_KEY_REVOKED = 'API_KEY_REVOKED',
}

export enum WebhookEvent {
  ENVELOPE_SENT = 'envelope.sent',
  ENVELOPE_VIEWED = 'envelope.viewed',
  ENVELOPE_COMPLETED = 'envelope.completed',
  ENVELOPE_DECLINED = 'envelope.declined',
  ENVELOPE_VOIDED = 'envelope.voided',
  ENVELOPE_EXPIRED = 'envelope.expired',
  RECIPIENT_COMPLETED = 'recipient.completed',
  RECIPIENT_DECLINED = 'recipient.declined',
}

export enum StorageDriver {
  LOCAL = 'local',
  S3 = 's3',
}

export enum RenderingMode {
  PDF_OVERLAY = 'PDF_OVERLAY',
}

// ===== Shared Interfaces =====

export interface PaginationQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ApiErrorResponse {
  statusCode: number;
  message: string;
  error: string;
  correlationId?: string;
  timestamp: string;
}

export interface NormalizedCoordinates {
  normalizedX: number; // 0-1 range relative to page width
  normalizedY: number; // 0-1 range relative to page height
  normalizedWidth: number;
  normalizedHeight: number;
}

export interface FieldCoordinates extends NormalizedCoordinates {
  pageNumber: number;
  x: number; // absolute px at design time
  y: number;
  width: number;
  height: number;
}

// ===== Constants =====

export const MAX_FILE_SIZE_MB = 25;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
export const ALLOWED_PDF_MIME_TYPES = ['application/pdf'];
export const SIGNER_TOKEN_PREFIX = 'stkn_';
export const API_KEY_PREFIX = 'sdak_';
export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 100;
export const MAX_RECIPIENTS_PER_ENVELOPE = 50;
export const MAX_FIELDS_PER_PAGE = 200;
