// ===== Header & Footer Presets =====
// Static preset library for template builder.
// Selecting a preset populates headerConfig/footerConfig with structured JSON.

export interface PresetField {
  key: string;
  label: string;
  type: "text" | "toggle" | "select" | "image";
  defaultValue: string | boolean;
  placeholder?: string;
  options?: { value: string; label: string }[];
  description?: string;
}

export interface HeaderPreset {
  id: string;
  name: string;
  description: string;
  thumbnail: string; // emoji or icon identifier
  fields: PresetField[];
  /** Generate the config object from filled-in field values */
  buildConfig: (values: Record<string, string | boolean>) => HeaderConfig;
}

export interface FooterPreset {
  id: string;
  name: string;
  description: string;
  thumbnail: string;
  fields: PresetField[];
  buildConfig: (values: Record<string, string | boolean>) => FooterConfig;
}

// ===== Config Shapes =====

export interface HeaderConfig {
  enabled: boolean;
  mode: "preset" | "custom" | "advanced";
  presetId?: string;
  presetValues?: Record<string, string | boolean>;
  text?: string; // backward compat for advanced mode
  html?: string; // HTML for advanced mode
  css?: string; // CSS for advanced mode
  blocks?: LayoutBlock[];
  /** Override the default header zone height (px). Default: 36 */
  zoneHeight?: number;
}

export interface FooterConfig {
  enabled: boolean;
  mode: "preset" | "custom" | "advanced";
  presetId?: string;
  presetValues?: Record<string, string | boolean>;
  text?: string; // backward compat for advanced mode
  html?: string; // HTML for advanced mode
  css?: string; // CSS for advanced mode
  blocks?: LayoutBlock[];
  /** Override the default footer zone height (px). Default: 44 */
  zoneHeight?: number;
}

export type LayoutBlockType =
  | "text"
  | "logo"
  | "divider"
  | "page-number"
  | "company-name"
  | "date"
  | "legal-note"
  | "spacer";

export interface LayoutBlock {
  id: string;
  type: LayoutBlockType;
  value: string;
  align: "left" | "center" | "right";
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  imageUrl?: string;
  imageWidth?: number;
  imageHeight?: number;
}

// ===== Utility =====
let _blockId = 0;
export function newBlockId(): string {
  return `blk_${Date.now()}_${++_blockId}`;
}

// ===== Header Presets =====

export const HEADER_PRESETS: HeaderPreset[] = [
  {
    id: "corporate-standard",
    name: "Corporate Standard",
    description: "Company name with document title and confidentiality notice",
    thumbnail: "🏢",
    fields: [
      {
        key: "companyName",
        label: "Company Name",
        type: "text",
        defaultValue: "",
        placeholder: "Acme Corporation",
      },
      {
        key: "documentTitle",
        label: "Document Title",
        type: "text",
        defaultValue: "",
        placeholder: "Master Services Agreement",
      },
      {
        key: "confidential",
        label: "Show Confidential Badge",
        type: "toggle",
        defaultValue: true,
      },
    ],
    buildConfig: (v) => ({
      enabled: true,
      mode: "preset",
      presetId: "corporate-standard",
      presetValues: v,
      blocks: [
        {
          id: newBlockId(),
          type: "text",
          value: String(v.companyName || "Company Name"),
          align: "left",
          fontSize: 14,
          bold: true,
        },
        {
          id: newBlockId(),
          type: "text",
          value: String(v.documentTitle || "Document Title"),
          align: "center",
          fontSize: 12,
        },
        ...(v.confidential
          ? [
              {
                id: newBlockId(),
                type: "text" as const,
                value: "CONFIDENTIAL",
                align: "right" as const,
                fontSize: 10,
                bold: true,
                italic: true,
              },
            ]
          : []),
      ],
    }),
  },
  {
    id: "logo-title",
    name: "Logo + Title",
    description: "Company logo on the left with document title centered",
    thumbnail: "🖼️",
    fields: [
      {
        key: "logoUrl",
        label: "Logo URL",
        type: "image",
        defaultValue: "",
        placeholder: "https://... or use tenant logo",
      },
      {
        key: "documentTitle",
        label: "Document Title",
        type: "text",
        defaultValue: "",
        placeholder: "Service Agreement",
      },
    ],
    buildConfig: (v) => ({
      enabled: true,
      mode: "preset",
      presetId: "logo-title",
      presetValues: v,
      blocks: [
        {
          id: newBlockId(),
          type: "logo",
          value: "",
          align: "left",
          imageUrl: String(v.logoUrl || ""),
          imageWidth: 120,
          imageHeight: 40,
        },
        {
          id: newBlockId(),
          type: "text",
          value: String(v.documentTitle || "Document Title"),
          align: "center",
          fontSize: 14,
          bold: true,
        },
      ],
    }),
  },
  {
    id: "minimal",
    name: "Minimal",
    description: "Clean single-line header with document title only",
    thumbnail: "✨",
    fields: [
      {
        key: "title",
        label: "Header Text",
        type: "text",
        defaultValue: "",
        placeholder: "Non-Disclosure Agreement",
      },
    ],
    buildConfig: (v) => ({
      enabled: true,
      mode: "preset",
      presetId: "minimal",
      presetValues: v,
      blocks: [
        {
          id: newBlockId(),
          type: "text",
          value: String(v.title || "Document"),
          align: "center",
          fontSize: 12,
          bold: true,
        },
      ],
    }),
  },
  {
    id: "branded-bar",
    name: "Branded Bar",
    description: "Full-width colored header bar with company name and date",
    thumbnail: "🎨",
    fields: [
      {
        key: "companyName",
        label: "Company Name",
        type: "text",
        defaultValue: "",
        placeholder: "Acme Corp",
      },
      {
        key: "showDate",
        label: "Show Date",
        type: "toggle",
        defaultValue: true,
      },
    ],
    buildConfig: (v) => ({
      enabled: true,
      mode: "preset",
      presetId: "branded-bar",
      presetValues: v,
      blocks: [
        {
          id: newBlockId(),
          type: "company-name",
          value: String(v.companyName || "Company"),
          align: "left",
          fontSize: 13,
          bold: true,
        },
        ...(v.showDate
          ? [
              {
                id: newBlockId(),
                type: "date" as const,
                value: "{{date}}",
                align: "right" as const,
                fontSize: 10,
              },
            ]
          : []),
      ],
    }),
  },
  {
    id: "legal-formal",
    name: "Legal / Formal",
    description:
      "Formal header with company, subtitle, and confidentiality line",
    thumbnail: "⚖️",
    fields: [
      {
        key: "companyName",
        label: "Company Name",
        type: "text",
        defaultValue: "",
        placeholder: "Smith & Associates LLP",
      },
      {
        key: "subtitle",
        label: "Subtitle",
        type: "text",
        defaultValue: "",
        placeholder: "Attorneys at Law",
      },
      {
        key: "notice",
        label: "Notice Text",
        type: "text",
        defaultValue: "PRIVILEGED AND CONFIDENTIAL",
        placeholder: "PRIVILEGED AND CONFIDENTIAL",
      },
    ],
    buildConfig: (v) => ({
      enabled: true,
      mode: "preset",
      presetId: "legal-formal",
      presetValues: v,
      blocks: [
        {
          id: newBlockId(),
          type: "text",
          value: String(v.companyName || "Firm Name"),
          align: "center",
          fontSize: 14,
          bold: true,
        },
        {
          id: newBlockId(),
          type: "text",
          value: String(v.subtitle || ""),
          align: "center",
          fontSize: 10,
          italic: true,
        },
        { id: newBlockId(), type: "divider", value: "", align: "center" },
        {
          id: newBlockId(),
          type: "text",
          value: String(v.notice || "CONFIDENTIAL"),
          align: "center",
          fontSize: 9,
          bold: true,
        },
      ],
    }),
  },
];

// ===== Footer Presets =====

export const FOOTER_PRESETS: FooterPreset[] = [
  {
    id: "standard-page-number",
    name: "Page Numbers",
    description: "Centered page number with optional company name",
    thumbnail: "#️⃣",
    fields: [
      {
        key: "companyName",
        label: "Company Name (optional)",
        type: "text",
        defaultValue: "",
        placeholder: "Acme Corp",
      },
      {
        key: "format",
        label: "Page Format",
        type: "select",
        defaultValue: "page-of-total",
        options: [
          { value: "page-of-total", label: "Page X of Y" },
          { value: "page-only", label: "Page X" },
          { value: "dash", label: "— X —" },
        ],
      },
    ],
    buildConfig: (v) => ({
      enabled: true,
      mode: "preset",
      presetId: "standard-page-number",
      presetValues: v,
      blocks: [
        ...(v.companyName
          ? [
              {
                id: newBlockId(),
                type: "company-name" as const,
                value: String(v.companyName),
                align: "left" as const,
                fontSize: 9,
              },
            ]
          : []),
        {
          id: newBlockId(),
          type: "page-number",
          value: String(v.format || "page-of-total"),
          align: "center",
          fontSize: 9,
        },
      ],
    }),
  },
  {
    id: "corporate-footer",
    name: "Corporate",
    description: "Company name, page number, and confidentiality note",
    thumbnail: "🏢",
    fields: [
      {
        key: "companyName",
        label: "Company Name",
        type: "text",
        defaultValue: "",
        placeholder: "Acme Corporation",
      },
      {
        key: "confidentialityNote",
        label: "Confidentiality Note",
        type: "text",
        defaultValue:
          "This document is confidential and intended solely for the addressee.",
        placeholder: "Confidentiality text...",
      },
    ],
    buildConfig: (v) => ({
      enabled: true,
      mode: "preset",
      presetId: "corporate-footer",
      presetValues: v,
      blocks: [
        { id: newBlockId(), type: "divider", value: "", align: "center" },
        {
          id: newBlockId(),
          type: "company-name",
          value: String(v.companyName || "Company"),
          align: "left",
          fontSize: 9,
          bold: true,
        },
        {
          id: newBlockId(),
          type: "page-number",
          value: "page-of-total",
          align: "right",
          fontSize: 9,
        },
        {
          id: newBlockId(),
          type: "legal-note",
          value: String(v.confidentialityNote || "Confidential"),
          align: "center",
          fontSize: 8,
          italic: true,
        },
      ],
    }),
  },
  {
    id: "legal-footer",
    name: "Legal",
    description: "Formal legal footer with firm info, page, and disclaimer",
    thumbnail: "⚖️",
    fields: [
      {
        key: "firmName",
        label: "Firm / Company",
        type: "text",
        defaultValue: "",
        placeholder: "Smith & Associates LLP",
      },
      {
        key: "address",
        label: "Address Line",
        type: "text",
        defaultValue: "",
        placeholder: "123 Main St, Suite 400, New York, NY 10001",
      },
      {
        key: "disclaimer",
        label: "Disclaimer",
        type: "text",
        defaultValue:
          "This document and its contents are privileged and confidential.",
        placeholder: "Legal disclaimer...",
      },
    ],
    buildConfig: (v) => ({
      enabled: true,
      mode: "preset",
      presetId: "legal-footer",
      presetValues: v,
      blocks: [
        { id: newBlockId(), type: "divider", value: "", align: "center" },
        {
          id: newBlockId(),
          type: "text",
          value: String(v.firmName || "Firm Name"),
          align: "center",
          fontSize: 9,
          bold: true,
        },
        {
          id: newBlockId(),
          type: "text",
          value: String(v.address || ""),
          align: "center",
          fontSize: 8,
        },
        {
          id: newBlockId(),
          type: "page-number",
          value: "page-of-total",
          align: "center",
          fontSize: 8,
        },
        {
          id: newBlockId(),
          type: "legal-note",
          value: String(v.disclaimer || ""),
          align: "center",
          fontSize: 7,
          italic: true,
        },
      ],
    }),
  },
  {
    id: "branded-footer",
    name: "Branded + Logo",
    description: "Company logo, name, and page number",
    thumbnail: "🎨",
    fields: [
      {
        key: "logoUrl",
        label: "Logo URL",
        type: "image",
        defaultValue: "",
        placeholder: "https://... or use tenant logo",
      },
      {
        key: "companyName",
        label: "Company Name",
        type: "text",
        defaultValue: "",
        placeholder: "Acme Corp",
      },
    ],
    buildConfig: (v) => ({
      enabled: true,
      mode: "preset",
      presetId: "branded-footer",
      presetValues: v,
      blocks: [
        { id: newBlockId(), type: "divider", value: "", align: "center" },
        {
          id: newBlockId(),
          type: "logo",
          value: "",
          align: "left",
          imageUrl: String(v.logoUrl || ""),
          imageWidth: 80,
          imageHeight: 28,
        },
        {
          id: newBlockId(),
          type: "company-name",
          value: String(v.companyName || "Company"),
          align: "center",
          fontSize: 9,
        },
        {
          id: newBlockId(),
          type: "page-number",
          value: "page-of-total",
          align: "right",
          fontSize: 9,
        },
      ],
    }),
  },
  {
    id: "contact-footer",
    name: "Contact Info",
    description: "Contact details with page number",
    thumbnail: "📧",
    fields: [
      {
        key: "companyName",
        label: "Company Name",
        type: "text",
        defaultValue: "",
        placeholder: "Acme Corp",
      },
      {
        key: "phone",
        label: "Phone",
        type: "text",
        defaultValue: "",
        placeholder: "+1 (555) 123-4567",
      },
      {
        key: "email",
        label: "Email",
        type: "text",
        defaultValue: "",
        placeholder: "contact@example.com",
      },
      {
        key: "website",
        label: "Website",
        type: "text",
        defaultValue: "",
        placeholder: "www.example.com",
      },
    ],
    buildConfig: (v) => ({
      enabled: true,
      mode: "preset",
      presetId: "contact-footer",
      presetValues: v,
      blocks: [
        { id: newBlockId(), type: "divider", value: "", align: "center" },
        {
          id: newBlockId(),
          type: "company-name",
          value: String(v.companyName || "Company"),
          align: "center",
          fontSize: 9,
          bold: true,
        },
        {
          id: newBlockId(),
          type: "text",
          value: [v.phone, v.email, v.website].filter(Boolean).join("  |  "),
          align: "center",
          fontSize: 8,
        },
        {
          id: newBlockId(),
          type: "page-number",
          value: "page-of-total",
          align: "center",
          fontSize: 8,
        },
      ],
    }),
  },
];

// ===== Footer Builder Default Blocks =====

export const FOOTER_BLOCK_TYPES: {
  type: LayoutBlockType;
  label: string;
  icon: string;
  defaultValue: string;
}[] = [
  {
    type: "text",
    label: "Text Block",
    icon: "T",
    defaultValue: "Enter text...",
  },
  { type: "logo", label: "Logo / Image", icon: "🖼", defaultValue: "" },
  { type: "divider", label: "Divider Line", icon: "—", defaultValue: "" },
  {
    type: "page-number",
    label: "Page Number",
    icon: "#",
    defaultValue: "page-of-total",
  },
  {
    type: "company-name",
    label: "Company Name",
    icon: "🏢",
    defaultValue: "{{tenant.name}}",
  },
  { type: "date", label: "Date", icon: "📅", defaultValue: "{{date}}" },
  {
    type: "legal-note",
    label: "Legal / Disclaimer",
    icon: "⚖",
    defaultValue: "This document is confidential.",
  },
  { type: "spacer", label: "Spacer", icon: "↕", defaultValue: "" },
];

// ===== Migration Helper =====
// Parse old-style { enabled, text } config into new structure

export function migrateHeaderConfig(
  raw: Record<string, unknown> | null,
): HeaderConfig {
  if (!raw) return { enabled: false, mode: "preset" };
  // Already new format
  if (
    raw.mode === "preset" ||
    raw.mode === "custom" ||
    raw.mode === "advanced"
  ) {
    return raw as unknown as HeaderConfig;
  }
  // Old format: { enabled, text }
  const text = String(raw.text ?? "");
  if (!text.trim()) {
    return { enabled: Boolean(raw.enabled), mode: "preset" };
  }
  return { enabled: Boolean(raw.enabled), mode: "advanced", text };
}

export function migrateFooterConfig(
  raw: Record<string, unknown> | null,
): FooterConfig {
  if (!raw) return { enabled: false, mode: "preset" };
  if (
    raw.mode === "preset" ||
    raw.mode === "custom" ||
    raw.mode === "advanced"
  ) {
    return raw as unknown as FooterConfig;
  }
  const text = String(raw.text ?? "");
  if (!text.trim()) {
    return { enabled: Boolean(raw.enabled), mode: "preset" };
  }
  return { enabled: Boolean(raw.enabled), mode: "advanced", text };
}
