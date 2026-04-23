import { Module } from '@nestjs/common';
import { DocumentAssetsService } from './document-assets.service';
import { DocumentAssetsController } from './document-assets.controller';
import { DocumentImportModule } from '../document-import/document-import.module';
import { SigningModule } from '../signing/signing.module';

@Module({
  imports: [DocumentImportModule, SigningModule],
  controllers: [DocumentAssetsController],
  providers: [DocumentAssetsService],
  exports: [DocumentAssetsService],
})
export class DocumentAssetsModule {}
