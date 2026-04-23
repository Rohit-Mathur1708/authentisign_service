import { BodyBlock, BodyBlockType } from "@signdoc/shared";
import { sanitizeBuilderHtml } from "./sanitize-html";

/**
 * Renders an array of BodyBlock objects into HTML string.
 * Used when a template has structured bodyBlocks instead of (or alongside) raw builderHtml.
 */
export function renderBodyBlocksToHtml(blocks: BodyBlock[]): string {
  if (!blocks || blocks.length === 0) return "";

  return blocks.map(renderBlock).join("\n");
}

function renderBlock(block: BodyBlock): string {
  switch (block.type) {
    case BodyBlockType.HEADING:
      return renderHeading(block);
    case BodyBlockType.PARAGRAPH:
      return renderParagraph(block);
    case BodyBlockType.LIST:
      return renderList(block);
    case BodyBlockType.TABLE:
      return renderTable(block);
    case BodyBlockType.IMAGE:
      return renderImage(block);
    case BodyBlockType.DIVIDER:
      return '<hr style="border:none;border-top:1px solid #d1d5db;margin:12px 0;" />';
    case BodyBlockType.SPACER:
      return `<div style="height:${block.height ?? 16}px;"></div>`;
    case BodyBlockType.RAW_HTML:
      return sanitizeBuilderHtml(block.html);
    case BodyBlockType.PAGE_BREAK:
      return '<div data-page-break="true" style="page-break-after:always;break-after:page;height:0;"></div>';
    default:
      return "";
  }
}

function renderHeading(
  block: Extract<BodyBlock, { type: BodyBlockType.HEADING }>,
): string {
  const tag = `h${block.level}`;
  const style = block.align ? ` style="text-align:${block.align}"` : "";
  const text = escapeHtml(block.text);
  return `<${tag}${style}>${text}</${tag}>`;
}

function renderParagraph(
  block: Extract<BodyBlock, { type: BodyBlockType.PARAGRAPH }>,
): string {
  const style = block.align ? ` style="text-align:${block.align}"` : "";
  // Paragraph html may contain inline formatting (bold, italic, etc.)
  return `<p${style}>${sanitizeBuilderHtml(block.html)}</p>`;
}

function renderList(
  block: Extract<BodyBlock, { type: BodyBlockType.LIST }>,
): string {
  const tag = block.ordered ? "ol" : "ul";
  const items = block.items
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join("");
  return `<${tag}>${items}</${tag}>`;
}

function renderTable(
  block: Extract<BodyBlock, { type: BodyBlockType.TABLE }>,
): string {
  const borderStyle = block.borderless
    ? ""
    : "border:1px solid #d1d5db;border-collapse:collapse;";
  const cellStyle = block.borderless
    ? "padding:4px 8px;"
    : "border:1px solid #d1d5db;padding:4px 8px;";

  let html = `<table style="width:100%;${borderStyle}">`;

  if (block.headers && block.headers.length > 0) {
    html += "<thead><tr>";
    html += block.headers
      .map(
        (h) => `<th style="${cellStyle}font-weight:600;">${escapeHtml(h)}</th>`,
      )
      .join("");
    html += "</tr></thead>";
  }

  html += "<tbody>";
  for (const row of block.rows) {
    html += "<tr>";
    html += row
      .map((cell) => `<td style="${cellStyle}">${escapeHtml(cell)}</td>`)
      .join("");
    html += "</tr>";
  }
  html += "</tbody></table>";

  return html;
}

function renderImage(
  block: Extract<BodyBlock, { type: BodyBlockType.IMAGE }>,
): string {
  const styles: string[] = [];
  if (block.width) styles.push(`width:${block.width}px`);
  if (block.height) styles.push(`height:${block.height}px`);
  if (!block.width && !block.height) styles.push("max-width:100%");

  const imgStyle = styles.length ? ` style="${styles.join(";")}"` : "";
  const alt = block.alt ? escapeHtml(block.alt) : "";
  const img = `<img src="${escapeAttr(block.src)}" alt="${alt}"${imgStyle} />`;

  if (block.align) {
    return `<div style="text-align:${block.align}">${img}</div>`;
  }
  return img;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
