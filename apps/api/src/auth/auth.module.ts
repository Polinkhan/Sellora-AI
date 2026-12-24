import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { SessionGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { HumanCheck } from './human';

@Module({
  controllers: [AuthController],
  providers: [AuthService, SessionGuard, HumanCheck],
  exports: [AuthService, SessionGuard, HumanCheck],
})
export class AuthModule {}
