// ===== Enums =====

export enum TenantStatus {
  ACTIVE = "ACTIVE",
  SUSPENDED = "SUSPENDED",
  DEACTIVATED = "DEACTIVATED",
}

export enum UserStatus {
  ACTIVE = "ACTIVE",
  INVITED = "INVITED",
  DISABLED = "DISABLED",
}

export enum TemplateStatus {
  DRAFT = "DRAFT",
  PUBLISHED = "PUBLISHED",
  ARCHIVED = "ARCHIVED",
}

export enum FieldType {
  SIGNATURE = "SIGNATURE",
  INITIALS = "INITIALS",
  DATE_SIGNED = "DATE_SIGNED",
  FULL_NAME = "FULL_NAME",
  EMAIL = "EMAIL",
  COMPANY = "COMPANY",
  TITLE = "TITLE",
  TEXT = "TEXT",
  MULTILINE_TEXT = "MULTILINE_TEXT",
  CHECKBOX = "CHECKBOX",
  RADIO = "RADIO",
  DROPDOWN = "DROPDOWN",
  NUMBER = "NUMBER",
  READONLY = "READONLY",
}

export enum TemplateComponentType {
  HEADER = "HEADER",
  FOOTER = "FOOTER",
  TEXT_BLOCK = "TEXT_BLOCK",
  IMAGE_BLOCK = "IMAGE_BLOCK",
  RECIPIENT_BLOCK = "RECIPIENT_BLOCK",
  MERGE_FIELD_GROUP = "MERGE_FIELD_GROUP",
  LEGAL_BLOCK = "LEGAL_BLOCK",
}

export enum MergeFieldScope {
  TENANT = "TENANT",
  SENDER = "SENDER",
  RECIPIENT = "RECIPIENT",
  ENVELOPE = "ENVELOPE",
  SYSTEM = "SYSTEM",
  CUSTOM = "CUSTOM",
}

export enum EnvelopeStatus {
  DRAFT = "DRAFT",
  SENT = "SENT",
  DELIVERED = "DELIVERED",
  IN_PROGRESS = "IN_PROGRESS",
  COMPLETED = "COMPLETED",
  DECLINED = "DECLINED",
  VOIDED = "VOIDED",
  EXPIRED = "EXPIRED",
}

export enum RecipientType {
  SIGNER = "SIGNER",
  APPROVER = "APPROVER",
  CC = "CC",
  VIEWER = "VIEWER",
}

export enum RecipientStatus {
  PENDING = "PENDING",
  SENT = "SENT",
  DELIVERED = "DELIVERED",
  COMPLETED = "COMPLETED",
  DECLINED = "DECLINED",
  VOIDED = "VOIDED",
}

export enum AuditAction {
  USER_LOGIN = "USER_LOGIN",
  USER_LOGOUT = "USER_LOGOUT",
  USER_INVITED = "USER_INVITED",
  USER_CREATED = "USER_CREATED",
  USER_UPDATED = "USER_UPDATED",
  USER_DISABLED = "USER_DISABLED",
  USER_PASSWORD_RESET_REQUESTED = "USER_PASSWORD_RESET_REQUESTED",
  USER_PASSWORD_RESET_COMPLETED = "USER_PASSWORD_RESET_COMPLETED",
  USER_MFA_ENROLLED = "USER_MFA_ENROLLED",
  USER_MFA_VERIFIED = "USER_MFA_VERIFIED",
  USER_MFA_DISABLED = "USER_MFA_DISABLED",
  USER_MFA_RECOVERY_USED = "USER_MFA_RECOVERY_USED",
  TENANT_CREATED = "TENANT_CREATED",
  TENANT_UPDATED = "TENANT_UPDATED",
  TENANT_SUSPENDED = "TENANT_SUSPENDED",
  TENANT_ACTIVATED = "TENANT_ACTIVATED",
  TENANT_SECURITY_POLICY_UPDATED = "TENANT_SECURITY_POLICY_UPDATED",
  TEMPLATE_CREATED = "TEMPLATE_CREATED",
  TEMPLATE_UPDATED = "TEMPLATE_UPDATED",
  TEMPLATE_PUBLISHED = "TEMPLATE_PUBLISHED",
  TEMPLATE_ARCHIVED = "TEMPLATE_ARCHIVED",
  TEMPLATE_UNARCHIVED = "TEMPLATE_UNARCHIVED",
  TEMPLATE_CLONED = "TEMPLATE_CLONED",
  ENVELOPE_CREATED = "ENVELOPE_CREATED",
  ENVELOPE_SENT = "ENVELOPE_SENT",
  ENVELOPE_VIEWED = "ENVELOPE_VIEWED",
  ENVELOPE_SIGNED = "ENVELOPE_SIGNED",
  ENVELOPE_COMPLETED = "ENVELOPE_COMPLETED",
  ENVELOPE_DECLINED = "ENVELOPE_DECLINED",
  ENVELOPE_VOIDED = "ENVELOPE_VOIDED",
  ENVELOPE_EXPIRED = "ENVELOPE_EXPIRED",
  ENVELOPE_REMINDED = "ENVELOPE_REMINDED",
  ENVELOPE_FINALIZED = "ENVELOPE_FINALIZED",
  DOCUMENT_UPLOADED = "DOCUMENT_UPLOADED",
  DOCUMENT_DOWNLOADED = "DOCUMENT_DOWNLOADED",
  DOCUMENT_FINALIZED = "DOCUMENT_FINALIZED",
  CERTIFICATE_GENERATED = "CERTIFICATE_GENERATED",
  FIELD_VALUE_SUBMITTED = "FIELD_VALUE_SUBMITTED",
  SIGNING_SESSION_CREATED = "SIGNING_SESSION_CREATED",
  SIGNING_SESSION_COMPLETED = "SIGNING_SESSION_COMPLETED",
  APPROVAL_REQUESTED = "APPROVAL_REQUESTED",
  APPROVAL_COMPLETED = "APPROVAL_COMPLETED",
  APPROVAL_REJECTED = "APPROVAL_REJECTED",
  WEBHOOK_CREATED = "WEBHOOK_CREATED",
  WEBHOOK_UPDATED = "WEBHOOK_UPDATED",
  WEBHOOK_DELETED = "WEBHOOK_DELETED",
  WEBHOOK_DELIVERED = "WEBHOOK_DELIVERED",
  WEBHOOK_FAILED = "WEBHOOK_FAILED",
  WEBHOOK_TEST_SENT = "WEBHOOK_TEST_SENT",
  API_KEY_CREATED = "API_KEY_CREATED",
  API_KEY_ROTATED = "API_KEY_ROTATED",
  API_KEY_REVOKED = "API_KEY_REVOKED",
  SUPER_ADMIN_TENANT_ACTION = "SUPER_ADMIN_TENANT_ACTION",
  EMAIL_TEMPLATE_UPDATED = "EMAIL_TEMPLATE_UPDATED",
  BILLING_PLAN_UPDATED = "BILLING_PLAN_UPDATED",
  BILLING_PAYMENT_PROCESSED = "BILLING_PAYMENT_PROCESSED",
  SANDBOX_API_KEY_CREATED = "SANDBOX_API_KEY_CREATED",
}

export enum WebhookEvent {
  ENVELOPE_SENT = "envelope.sent",
  ENVELOPE_VIEWED = "envelope.viewed",
  ENVELOPE_COMPLETED = "envelope.completed",
  ENVELOPE_DECLINED = "envelope.declined",
  ENVELOPE_VOIDED = "envelope.voided",
  ENVELOPE_EXPIRED = "envelope.expired",
  ENVELOPE_FINALIZED = "envelope.finalized",
  RECIPIENT_COMPLETED = "recipient.completed",
  RECIPIENT_DECLINED = "recipient.declined",
  TEMPLATE_PUBLISHED = "template.published",
  TEMPLATE_ARCHIVED = "template.archived",
  TEMPLATE_UNARCHIVED = "template.unarchived",
  APPROVAL_REQUESTED = "approval.requested",
  APPROVAL_COMPLETED = "approval.completed",
  APPROVAL_REJECTED = "approval.rejected",
  SIGNER_OPENED = "signer.opened",
  SIGNER_COMPLETED = "signer.completed",
  PASSWORD_RESET_REQUESTED = "password_reset.requested",
  PASSWORD_RESET_COMPLETED = "password_reset.completed",
  DOCUMENT_FINALIZED = "document.finalized",
}

export enum StorageDriver {
  LOCAL = "local",
  S3 = "s3",
}

export enum RenderingMode {
  PDF_OVERLAY = "PDF_OVERLAY",
  COMPOSITE_LAYOUT = "COMPOSITE_LAYOUT",
  BUILDER = "BUILDER",
}

export enum MfaMethod {
  TOTP = "TOTP",
  EMAIL = "EMAIL",
}

export enum ApprovalStatus {
  PENDING = "PENDING",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
}

export enum ApiKeyMode {
  LIVE = "LIVE",
  SANDBOX = "SANDBOX",
}

// ===== Shared Interfaces =====

export interface PaginationQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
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

export interface TemplateVersionComponent {
  id?: string;
  name: string;
  componentType: TemplateComponentType;
  key?: string;
  pageNumber?: number;
  orderIndex?: number;
  config?: Record<string, unknown> | null;
}

export interface TemplateVersionMergeField {
  id?: string;
  key: string;
  label: string;
  scope: MergeFieldScope;
  required?: boolean;
  sampleValue?: string;
  fallbackValue?: string;
  config?: Record<string, unknown> | null;
}

// ===== Body Block Types =====

/**
 * Block types for structured document body content.
 * Used as the schema for TemplateVersion.bodyBlocks JSON field.
 */
export enum BodyBlockType {
  HEADING = "HEADING",
  PARAGRAPH = "PARAGRAPH",
  LIST = "LIST",
  TABLE = "TABLE",
  IMAGE = "IMAGE",
  DIVIDER = "DIVIDER",
  SPACER = "SPACER",
  RAW_HTML = "RAW_HTML",
  PAGE_BREAK = "PAGE_BREAK",
}

export interface BodyBlockBase {
  id: string;
  type: BodyBlockType;
}

export interface HeadingBlock extends BodyBlockBase {
  type: BodyBlockType.HEADING;
  level: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
  align?: "left" | "center" | "right";
}

export interface ParagraphBlock extends BodyBlockBase {
  type: BodyBlockType.PARAGRAPH;
  html: string;
  align?: "left" | "center" | "right" | "justify";
}

export interface ListBlock extends BodyBlockBase {
  type: BodyBlockType.LIST;
  ordered: boolean;
  items: string[];
}

export interface TableBlock extends BodyBlockBase {
  type: BodyBlockType.TABLE;
  headers?: string[];
  rows: string[][];
  borderless?: boolean;
}

export interface ImageBlock extends BodyBlockBase {
  type: BodyBlockType.IMAGE;
  src: string;
  alt?: string;
  width?: number;
  height?: number;
  align?: "left" | "center" | "right";
}

export interface DividerBlock extends BodyBlockBase {
  type: BodyBlockType.DIVIDER;
}

export interface SpacerBlock extends BodyBlockBase {
  type: BodyBlockType.SPACER;
  height?: number;
}

export interface RawHtmlBlock extends BodyBlockBase {
  type: BodyBlockType.RAW_HTML;
  html: string;
}

export interface PageBreakBlock extends BodyBlockBase {
  type: BodyBlockType.PAGE_BREAK;
}

export type BodyBlock =
  | HeadingBlock
  | ParagraphBlock
  | ListBlock
  | TableBlock
  | ImageBlock
  | DividerBlock
  | SpacerBlock
  | RawHtmlBlock
  | PageBreakBlock;

// ===== Constants =====

export const MAX_FILE_SIZE_MB = 25;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
export const ALLOWED_PDF_MIME_TYPES = ["application/pdf"];
export const ALLOWED_IMPORT_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // DOCX
  "text/plain",
  "text/rtf",
  "application/rtf",
  "text/html",
];
export const SIGNER_TOKEN_PREFIX = "stkn_";
export const API_KEY_PREFIX = "sdak_";
export const SANDBOX_API_KEY_PREFIX = "sdsk_";
export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 100;
export const MAX_RECIPIENTS_PER_ENVELOPE = 50;
export const MAX_FIELDS_PER_PAGE = 200;
export const PASSWORD_RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour
export const MFA_CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const MFA_MAX_ATTEMPTS = 5;
