import { Injectable, BadRequestException } from '@nestjs/common';
import { ALLOWED_IMPORT_MIME_TYPES } from '@signdoc/shared';
import * as mammoth from 'mammoth';
import { sanitizeBuilderHtml } from '../../common/utils/sanitize-html';

@Injectable()
export class DocumentImportService {
  /**
   * Validate that the uploaded file is an allowed import type.
   */
  validateImportFile(mimeType: string, originalFilename: string): void {
    if (!ALLOWED_IMPORT_MIME_TYPES.includes(mimeType as any)) {
      throw new BadRequestException(
        `Unsupported file type: ${mimeType}. Allowed types: PDF, DOCX, TXT, RTF, HTML`,
      );
    }
  }

  /**
   * Convert a non-PDF document to HTML for the BUILDER rendering mode.
   * For PDF files, this is a no-op (returns null to indicate native PDF handling).
   */
  async convertToHtml(buffer: Buffer, mimeType: string): Promise<string | null> {
    if (mimeType === 'application/pdf') {
      return null; // PDF is handled natively
    }

    if (mimeType === 'text/plain') {
      const text = buffer.toString('utf-8');
      return `<div style="font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.7; color: #1a1a2e; padding: 48px 56px; font-size: 12px;">
${text
  .split('\n')
  .map((line) => `<p style="margin: 0 0 8px 0;">${this.escapeHtml(line) || '&nbsp;'}</p>`)
  .join('\n')}
</div>`;
    }

    if (mimeType === 'text/html') {
      return sanitizeBuilderHtml(buffer.toString('utf-8'));
    }

    if (mimeType === 'text/rtf' || mimeType === 'application/rtf') {
      // Basic RTF to text extraction (strip RTF control words)
      const rtfContent = buffer.toString('utf-8');
      const plainText = this.stripRtf(rtfContent);
      return `<div style="font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.7; color: #1a1a2e; padding: 48px 56px; font-size: 12px;">
${plainText
  .split('\n')
  .map((line) => `<p style="margin: 0 0 8px 0;">${this.escapeHtml(line) || '&nbsp;'}</p>`)
  .join('\n')}
</div>`;
    }

    if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      return this.convertDocxToHtml(buffer);
    }

    throw new BadRequestException(`Cannot convert ${mimeType} to viewable format`);
  }

  /**
   * Convert DOCX to HTML using mammoth.
   * Mammoth faithfully converts DOCX structure (headings, lists, tables, bold, italic, etc.)
   * into clean semantic HTML, then we wrap it with professional styling.
   */
  private async convertDocxToHtml(buffer: Buffer): Promise<string> {
    try {
      const result = await mammoth.convertToHtml(
        { buffer },
        {
          styleMap: [
            // Map DOCX heading styles to HTML headings with our styling
            "p[style-name='Heading 1'] => h1:fresh",
            "p[style-name='Heading 2'] => h2:fresh",
            "p[style-name='Heading 3'] => h3:fresh",
            "p[style-name='Title'] => h1.doc-title:fresh",
            "p[style-name='Subtitle'] => p.doc-subtitle:fresh",
          ],
        },
      );

      const bodyHtml = result.value;

      if (!bodyHtml || bodyHtml.trim().length === 0) {
        return '<div style="font-family: Arial, sans-serif; line-height: 1.6; padding: 48px 56px;"><p>[Document content could not be extracted]</p></div>';
      }

      // Wrap the converted HTML with professional styling
      return `<div style="font-family: 'Segoe UI', Arial, Helvetica, sans-serif; line-height: 1.7; color: #1a1a2e; padding: 48px 56px;">
<style>
  h1 { font-size: 22px; font-weight: 700; color: #0f0e22; margin: 28px 0 12px 0; }
  h1.doc-title { font-size: 26px; text-align: center; margin-bottom: 4px; }
  p.doc-subtitle { font-size: 14px; color: #666; text-align: center; margin: 0 0 24px 0; }
  h2 { font-size: 16px; font-weight: 700; color: #0f0e22; margin: 24px 0 10px 0; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid #6c63ff; padding-bottom: 6px; }
  h3 { font-size: 14px; font-weight: 600; color: #0f0e22; margin: 20px 0 8px 0; }
  p { font-size: 12px; margin: 0 0 10px 0; text-align: justify; }
  ul, ol { font-size: 12px; margin: 0 0 10px 0; padding-left: 24px; }
  li { margin: 0 0 4px 0; }
  table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 12px; }
  th { background: #f0eeff; padding: 10px 14px; text-align: left; font-weight: 600; color: #1a1a2e; border: 1px solid #d4d0f5; }
  td { padding: 10px 14px; border: 1px solid #e8e6f5; color: #333; }
  strong, b { font-weight: 600; }
  em, i { font-style: italic; }
  img { max-width: 100%; height: auto; margin: 8px 0; }
</style>
${bodyHtml}
</div>`;
    } catch (error) {
      // Fallback to basic text extraction
      const fallbackText = await this.extractDocxTextFallback(buffer);
      return `<div style="font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.7; color: #1a1a2e; padding: 48px 56px;">
${fallbackText
  .split('\n')
  .map((p) => `<p style="font-size: 12px; margin: 0 0 10px 0;">${this.escapeHtml(p)}</p>`)
  .join('')}
</div>`;
    }
  }

  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  private stripRtf(rtf: string): string {
    // Simple RTF stripping - remove control words and groups
    return rtf
      .replace(/\\[a-z]+[-]?\d*\s?/gi, '')
      .replace(/[{}]/g, '')
      .replace(/\\\\/g, '\\')
      .replace(/\\'/g, "'")
      .trim();
  }

  /**
   * Fallback text extraction for DOCX if mammoth fails.
   */
  private async extractDocxTextFallback(buffer: Buffer): Promise<string> {
    try {
      const content = buffer.toString('binary');
      const xmlMatch = content.match(/<w:body>([\s\S]*?)<\/w:body>/);
      if (xmlMatch) {
        const textParts: string[] = [];
        const regex = /<w:t[^>]*>(.*?)<\/w:t>/g;
        let match;
        while ((match = regex.exec(xmlMatch[1])) !== null) {
          textParts.push(match[1]);
        }
        return textParts.join(' ');
      }
      return '[Document content could not be extracted]';
    } catch {
      return '[Document content could not be extracted]';
    }
  }
}
