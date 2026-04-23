import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { EnvelopesService } from './envelopes.service';
import { EnvelopesController } from './envelopes.controller';

@Module({
  imports: [JwtModule.register({})],
  controllers: [EnvelopesController],
  providers: [EnvelopesService],
  exports: [EnvelopesService],
})
export class EnvelopesModule {}
