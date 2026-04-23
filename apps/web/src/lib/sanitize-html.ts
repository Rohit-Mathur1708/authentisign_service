import DOMPurify from "dompurify";

/**
 * Sanitize builder HTML content in the browser.
 * Strips scripts, event handlers, and dangerous elements while preserving
 * document formatting, styles, and fonts.
 */
export function sanitizeBuilderHtml(html: string): string {
  if (!html) return html;

  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      // Structure
      "div",
      "span",
      "p",
      "br",
      "hr",
      // Headings
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      // Lists
      "ul",
      "ol",
      "li",
      // Tables
      "table",
      "thead",
      "tbody",
      "tfoot",
      "tr",
      "th",
      "td",
      "caption",
      "colgroup",
      "col",
      // Inline formatting
      "strong",
      "b",
      "em",
      "i",
      "u",
      "s",
      "strike",
      "del",
      "ins",
      "sub",
      "sup",
      "mark",
      "small",
      "code",
      "pre",
      "blockquote",
      "abbr",
      "cite",
      "q",
      // Media
      "img",
      "figure",
      "figcaption",
      // Links
      "a",
      // Semantic
      "article",
      "section",
      "header",
      "footer",
      "nav",
      "main",
      "aside",
      "details",
      "summary",
      "address",
      // Style & meta (needed for embedded fonts/styles from imported docs)
      "style",
      "link",
    ],
    ALLOWED_ATTR: [
      "class",
      "id",
      "style",
      "title",
      "lang",
      "dir",
      "width",
      "height",
      "colspan",
      "rowspan",
      "cellpadding",
      "cellspacing",
      "border",
      "valign",
      "align",
      "href",
      "src",
      "alt",
      "target",
      "rel",
      "type",
      "media",
      "crossorigin",
    ],
    ALLOW_DATA_ATTR: false,
    ALLOWED_URI_REGEXP:
      /^(?:(?:https?|data|mailto):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i,
    FORCE_BODY: false,
    WHOLE_DOCUMENT: false,
  });
}

/**
 * Sanitize pasted HTML content. More aggressive — strips <style> and <link>
 * tags since pasted content should not bring its own stylesheets.
 */
export function sanitizePastedHtml(html: string): string {
  if (!html) return html;

  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      "div",
      "span",
      "p",
      "br",
      "hr",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "ul",
      "ol",
      "li",
      "table",
      "thead",
      "tbody",
      "tfoot",
      "tr",
      "th",
      "td",
      "caption",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "s",
      "del",
      "sub",
      "sup",
      "mark",
      "small",
      "code",
      "pre",
      "blockquote",
      "img",
      "a",
    ],
    ALLOWED_ATTR: [
      "class",
      "style",
      "title",
      "width",
      "height",
      "colspan",
      "rowspan",
      "href",
      "src",
      "alt",
      "target",
    ],
    ALLOW_DATA_ATTR: false,
    ALLOWED_URI_REGEXP:
      /^(?:(?:https?|data|mailto):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i,
  });
}
