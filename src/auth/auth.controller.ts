import { CurrentUser, PasswordHasher, Public, TokenService } from '@nestjs/authentication';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { PublicUser } from '../users/user.schema.js';
import { UsersService } from '../users/users.service.js';
import { LoginDto, RegisterDto, UpdateMeDto } from './auth.dto.js';

@Public()
@UseGuards(ThrottlerGuard)
@Controller('auth')
export class AuthController {
  constructor(
    private readonly users: UsersService,
    private readonly passwords: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  @Post('register')
  async register(@Body() body: RegisterDto) {
    const user = await this.users.create(
      body.email,
      await this.passwords.hash(body.password),
      body.name,
    );
    return this.signedIn(user);
  }

  @Post('login')
  @HttpCode(200)
  async login(@Body() body: LoginDto) {
    const found = await this.users.findCredentials(body.email);
    // Checked even without an account, so timing doesn't reveal which emails exist.
    const valid = await this.passwords.verify(body.password, found?.passwordHash);
    if (!valid || !found) throw new UnauthorizedException('Wrong email or password');
    return this.signedIn(found.user);
  }

  private async signedIn(user: PublicUser) {
    const { accessToken } = await this.tokens.issue(user.id, { method: 'password' });
    return { accessToken, user };
  }
}

@Controller('me')
export class MeController {
  constructor(private readonly users: UsersService) {}

  @Get()
  me(@CurrentUser() user: PublicUser) {
    return user;
  }

  @Patch()
  update(@CurrentUser() user: PublicUser, @Body() body: UpdateMeDto) {
    return this.users.rename(user.id, body.name);
  }
}
