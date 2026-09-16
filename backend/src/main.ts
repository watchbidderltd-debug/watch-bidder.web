import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
  process.exit(1);
});

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });

  app.enableCors({
    // LANDING_URL: the separate marketing/funnel app (landing/) — calls the
    // public endpoints directly (no proxy, no cookies), unlike frontend/.
    origin: [
      process.env.FRONTEND_URL ?? 'http://localhost:3000',
      process.env.LANDING_URL ?? 'http://localhost:3001',
    ],
    credentials: true, // required for Better Auth session cookie
  });

  app.use(cookieParser());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  await app.listen(process.env.PORT ?? 4000);
}
bootstrap();
