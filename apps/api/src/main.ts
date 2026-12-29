import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './bootstrap';
import { config } from './config';

async function main() {
  const env = config();
  const app = configureApp(await NestFactory.create(AppModule, { rawBody: true }));
  await app.listen(env.API_PORT, env.API_HOST);
  Logger.log(`API listening on http://localhost:${env.API_PORT}/v1`, 'Bootstrap');
}

void main();
