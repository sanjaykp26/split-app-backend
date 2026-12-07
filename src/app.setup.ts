import { INestApplication, ValidationPipe } from '@nestjs/common';

/** Setup shared by the server and the tests. */
export function configureApp(app: INestApplication) {
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  // Sign-in uses a bearer token, not cookies, so other origins gain nothing.
  app.enableCors({ origin: process.env.CORS_ORIGIN?.split(',').filter(Boolean) || true });
  app.enableShutdownHooks();
}
