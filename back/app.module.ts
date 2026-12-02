import { type DynamicModule, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';

import { pinoHttpOptions } from './shared/application/http/logging/pino-http-options.ts';
import { ConstraintProblemsModule } from './shared/application/http/problem-details/constraint-problems/constraint-problems.module.ts';
import { AppThrottlerGuard } from './shared/application/http/security/app-throttler.guard.ts';
import { DEFAULT_RATE_LIMIT } from './shared/application/http/security/http-security.constants.ts';
import { ClockModule } from './shared/infrastructure/clock/clock.module.ts';
import { AppConfig } from './shared/infrastructure/config/app-config.ts';
import { ConfigModule } from './shared/infrastructure/config/config.module.ts';
import { configSection } from './shared/infrastructure/config/sections/config-section.ts';
import { DatabaseModule } from './shared/infrastructure/database/database.module.ts';
import { ErrorReportingModule } from './shared/infrastructure/observability/error-reporting.module.ts';

import type { AppConfigs } from './config/app-configs.type.ts';

import { AuthConfig } from './auth/infrastructure/config/auth-config.ts';
import { AuthModule } from './auth/module.ts';
import { CatalogModule } from './catalog/module.ts';
import { HealthModule } from './health/module.ts';
import { PricingRuleModule } from './pricing-rule/module.ts';
import { QuoteModule } from './quote/module.ts';
import { ReportConfig } from './report/infrastructure/config/report-config.ts';
import { ReportModule } from './report/module.ts';

/**
 * The validated configuration comes in from main.ts (or the test harness), never from process.env
 * read deep inside a provider. The ThrottlerGuard is registered first so that a burst is rejected
 * before any token is verified.
 */
@Module({})
export class AppModule {
  static register(configs: AppConfigs): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.register([
          configSection(AppConfig, configs.app),
          configSection(AuthConfig, configs.auth),
          configSection(ReportConfig, configs.report),
        ]),
        LoggerModule.forRootAsync({
          inject: [AppConfig],
          useFactory: (appConfig: AppConfig) => ({
            pinoHttp: pinoHttpOptions(appConfig.values.logLevel),
          }),
        }),
        ThrottlerModule.forRoot({
          throttlers: [
            { ...DEFAULT_RATE_LIMIT, limit: configs.app.values.rateLimitPerMinute },
            ...AuthModule.THROTTLERS,
          ],
        }),
        ConstraintProblemsModule,
        DatabaseModule,
        ClockModule,
        ErrorReportingModule,
        HealthModule,
        AuthModule,
        CatalogModule,
        PricingRuleModule,
        QuoteModule,
        ReportModule,
      ],
      providers: [{ provide: APP_GUARD, useClass: AppThrottlerGuard }],
    };
  }
}
