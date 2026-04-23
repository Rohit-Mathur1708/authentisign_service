import { Module } from '@nestjs/common';
import { DocumentAssetsService } from './document-assets.service';
import { DocumentAssetsController } from './document-assets.controller';

@Module({
  controllers: [DocumentAssetsController],
  providers: [DocumentAssetsService],
  exports: [DocumentAssetsService],
})
export class DocumentAssetsModule {}
