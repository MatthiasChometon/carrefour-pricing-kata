import { Module } from '@nestjs/common';
import { HealthModule } from './health/module.ts';

@Module({
  imports: [HealthModule],
})
export class AppModule {}
