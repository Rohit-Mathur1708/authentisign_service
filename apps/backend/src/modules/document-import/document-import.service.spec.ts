import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { DocumentImportService } from './document-import.service';

describe('DocumentImportService', () => {
  let service: DocumentImportService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [DocumentImportService],
    }).compile();

    service = module.get<DocumentImportService>(DocumentImportService);
  });

  describe('validateImportFile', () => {
    it('should accept PDF files', () => {
      expect(() => service.validateImportFile('application/pdf', 'test.pdf')).not.toThrow();
    });

    it('should accept DOCX files', () => {
      expect(() =>
        service.validateImportFile(
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'test.docx',
        ),
      ).not.toThrow();
    });

    it('should accept text/plain files', () => {
      expect(() => service.validateImportFile('text/plain', 'test.txt')).not.toThrow();
    });

    it('should accept HTML files', () => {
      expect(() => service.validateImportFile('text/html', 'test.html')).not.toThrow();
    });

    it('should reject unsupported mime types', () => {
      expect(() => service.validateImportFile('image/png', 'test.png')).toThrow(
        BadRequestException,
      );
    });
  });

  describe('convertToHtml', () => {
    it('should return null for PDF (native handling)', async () => {
      const result = await service.convertToHtml(Buffer.from(''), 'application/pdf');
      expect(result).toBeNull();
    });

    it('should convert plain text to HTML with pre-wrap', async () => {
      const text = 'Hello World\nLine 2';
      const result = await service.convertToHtml(Buffer.from(text), 'text/plain');
      expect(result).toContain('pre');
      expect(result).toContain('Hello World');
    });

    it('should pass through HTML files', async () => {
      const html = '<h1>Test</h1><p>Content</p>';
      const result = await service.convertToHtml(Buffer.from(html), 'text/html');
      expect(result).toBe(html);
    });

    it('should convert RTF to text-based HTML', async () => {
      const rtf = '{\\rtf1 Hello World}';
      const result = await service.convertToHtml(Buffer.from(rtf), 'text/rtf');
      expect(result).toContain('Hello World');
    });

    it('should throw for unsupported conversion types', async () => {
      await expect(service.convertToHtml(Buffer.from(''), 'image/png')).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
