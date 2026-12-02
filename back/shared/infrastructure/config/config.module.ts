import { type DynamicModule, Global, Module } from '@nestjs/common';
import { assertDistinctSections } from './sections/assert-distinct-sections.ts';
import type { ConfigSection } from './sections/config-section.type.ts';

/**
 * Provides each validated configuration section under its own class: AppConfig for the shared
 * settings, and the section of each slice (AuthConfig, ReportConfig) without shared knowing them.
 */
@Global()
@Module({})
export class ConfigModule {
  static register(sections: readonly ConfigSection[]): DynamicModule {
    assertDistinctSections(sections);
    const providers = sections.map(({ provide, useValue }) => ({ provide, useValue }));
    return {
      module: ConfigModule,
      providers,
      exports: providers.map(({ provide }) => provide),
    };
  }
}
