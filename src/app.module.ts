import { AuthenticationModule, Public } from '@nestjs/authentication';
import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module.js';
import { LedgerModule } from './ledger/ledger.module.js';

@Public()
@Controller('health')
class HealthController {
  @Get()
  check() {
    return { status: 'ok' };
  }
}

function validateEnv(env: Record<string, unknown>) {
  for (const key of ['MONGODB_URI', 'JWT_SECRET']) {
    if (!env[key]) throw new Error(`${key} is not set. See backend/.env.example.`);
  }
  return env;
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGODB_URI'),
      }),
    }),
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        accessToken: { key: config.getOrThrow<string>('JWT_SECRET'), ttl: '30d' },
        // No refresh tokens: after 30 days the app asks to sign in again.
        refreshToken: false as const,
      }),
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 20 }]),
    AuthModule,
    LedgerModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
