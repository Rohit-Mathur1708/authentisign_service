import { Module } from '@nestjs/common';
import { DocumentImportService } from './document-import.service';

@Module({
  providers: [DocumentImportService],
  exports: [DocumentImportService],
})
export class DocumentImportModule {}
