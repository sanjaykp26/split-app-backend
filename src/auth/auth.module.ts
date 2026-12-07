import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { User, UserSchema } from '../users/user.schema.js';
import { UsersService } from '../users/users.service.js';
import { AuthController, MeController } from './auth.controller.js';
import { JwtAuth } from './jwt-auth.provider.js';

@Module({
  imports: [MongooseModule.forFeature([{ name: User.name, schema: UserSchema }])],
  controllers: [AuthController, MeController],
  providers: [UsersService, JwtAuth],
})
export class AuthModule {}
