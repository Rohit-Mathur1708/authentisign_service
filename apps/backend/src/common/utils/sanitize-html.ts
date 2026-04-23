import DOMPurify from 'isomorphic-dompurify';

/**
 * Sanitize builder HTML content to prevent XSS and strip dangerous elements
 * while preserving legitimate document formatting.
 *
 * Allows: structural HTML (h1-h6, p, div, span, table, ul, ol, li, etc.),
 *         inline styles, classes, links, images.
 * Strips: <script>, <iframe>, <object>, <embed>, event handlers (onclick, etc.),
 *         javascript: URIs, <form>/<input> elements.
 */
export function sanitizeBuilderHtml(html: string): string {
  if (!html) return html;

  return DOMPurify.sanitize(html, {
    // Allow all safe HTML tags for document content
    ALLOWED_TAGS: [
      // Structure
      'div',
      'span',
      'p',
      'br',
      'hr',
      // Headings
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      // Lists
      'ul',
      'ol',
      'li',
      // Tables
      'table',
      'thead',
      'tbody',
      'tfoot',
      'tr',
      'th',
      'td',
      'caption',
      'colgroup',
      'col',
      // Inline formatting
      'strong',
      'b',
      'em',
      'i',
      'u',
      's',
      'strike',
      'del',
      'ins',
      'sub',
      'sup',
      'mark',
      'small',
      'code',
      'pre',
      'blockquote',
      'abbr',
      'cite',
      'q',
      // Media
      'img',
      'figure',
      'figcaption',
      // Links
      'a',
      // Semantic
      'article',
      'section',
      'header',
      'footer',
      'nav',
      'main',
      'aside',
      'details',
      'summary',
      'address',
      // Style & meta (needed for embedded fonts/styles from imported docs)
      'style',
      'link',
    ],
    ALLOWED_ATTR: [
      // Global attrs
      'class',
      'id',
      'style',
      'title',
      'lang',
      'dir',
      // Dimensional attrs
      'width',
      'height',
      'colspan',
      'rowspan',
      'cellpadding',
      'cellspacing',
      'border',
      'valign',
      'align',
      // Link/image attrs
      'href',
      'src',
      'alt',
      'target',
      'rel',
      // Style tag attrs
      'type',
      'media',
      // Link tag attrs (for stylesheets/fonts)
      'crossorigin',
    ],
    // Allow data: URIs for inline images (signatures etc.)
    ALLOW_DATA_ATTR: false,
    ADD_URI_SAFE_ATTR: ['src'],
    ALLOWED_URI_REGEXP: /^(?:(?:https?|data|mailto):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i,
    // Keep <style> and <link> for embedded document styles/fonts
    FORCE_BODY: false,
    WHOLE_DOCUMENT: false,
  });
}
