import { Controller, Get, Module } from '@nestjs/common';
import { Roles, Session } from '@thallesp/nestjs-better-auth';
import type { createAuth } from '../auth/config/better-auth.config.js';

type UserSession = ReturnType<typeof createAuth>['$Infer']['Session'];

@Controller('users')
class UsersController {
  @Get('me')
  getMe(@Session() { user }: UserSession) {
    return { id: user.id, email: user.email, name: user.name, role: user.role };
  }
  @Get('access/super-admin')
  @Roles(['super_admin'])
  superAdminAccess() {
    return { role: 'super_admin' };
  }

  @Get('access/admin')
  @Roles(['admin'])
  adminAccess() {
    return { role: 'admin' };
  }

  @Get('access/guide')
  @Roles(['guide'])
  guideAccess() {
    return { role: 'guide' };
  }
}

@Module({ controllers: [UsersController] })
export class UsersModule {}
