import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

/** Background jobs without the web server: the same code as the API, scaled on its own. */
async function main() {
  process.env.RUN_JOBS = 'true';
  const { AppModule } = await import('./app.module');
  const app = await NestFactory.createApplicationContext(AppModule);
  app.enableShutdownHooks();
  Logger.log('Worker started', 'Bootstrap');
}

void main();
