import { Module } from '@nestjs/common';
import { HealthController } from './application/controller.ts';

@Module({
  controllers: [HealthController],
})
export class HealthModule {}
