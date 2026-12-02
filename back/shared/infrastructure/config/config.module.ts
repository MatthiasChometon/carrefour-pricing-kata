import { type DynamicModule, Global, Module } from '@nestjs/common';

/**
 * Provides each validated configuration section under its own class: AppConfig for the shared
 * settings, and the section of each slice (AuthConfig, ReportConfig) without shared knowing them.
 */
@Global()
@Module({})
export class ConfigModule {
  static register(sections: readonly object[]): DynamicModule {
    const providers = sections.map((section) => ({
      provide: section.constructor,
      useValue: section,
    }));
    return {
      module: ConfigModule,
      providers,
      exports: providers.map(({ provide }) => provide),
    };
  }
}
