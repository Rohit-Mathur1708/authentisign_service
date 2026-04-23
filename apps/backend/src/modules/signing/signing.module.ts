import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { SigningService } from './signing.service';
import { SigningController } from './signing.controller';
import { SigningTokenService } from './signing-token.service';

@Module({
  imports: [JwtModule.register({})],
  controllers: [SigningController],
  providers: [SigningService, SigningTokenService],
  exports: [SigningService, SigningTokenService],
})
export class SigningModule {}
