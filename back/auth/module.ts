import { Module } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import pg from 'pg';
import { AppConfig } from '../shared/infrastructure/config/app-config.ts';
import { AuthController } from './application/controller.ts';
import { JwtGuard } from './application/jwt.guard.ts';
import { RolesGuard } from './application/roles.guard.ts';
import { CaptchaVerifier } from './domain/captcha-verifier.ts';
import { IssueAccessToken } from './domain/issue-access-token.use-case.ts';
import { PasswordHasher } from './domain/password-hasher.ts';
import { TokenIssuer } from './domain/token-issuer.ts';
import { TokenVerifier } from './domain/token-verifier.ts';
import { UserAccountRepository } from './domain/user-account-repository.ts';
import { createCaptchaVerifier } from './infrastructure/create-captcha-verifier.ts';
import { JoseTokenIssuer } from './infrastructure/jose-token-issuer.ts';
import { JoseTokenVerifier } from './infrastructure/jose-token-verifier.ts';
import { PgUserAccountRepository } from './infrastructure/pg-user-account-repository.ts';
import { ScryptPasswordHasher } from './infrastructure/scrypt-password-hasher.ts';

/**
 * Wires the decorator-free domain with factories. JwtGuard then RolesGuard run globally, after the
 * ThrottlerGuard of the AppModule: every route is private unless marked @Public().
 */
@Module({
  controllers: [AuthController],
  providers: [
    {
      provide: UserAccountRepository,
      useFactory: (pool: pg.Pool): UserAccountRepository => new PgUserAccountRepository(pool),
      inject: [pg.Pool],
    },
    { provide: PasswordHasher, useFactory: (): PasswordHasher => new ScryptPasswordHasher() },
    {
      provide: CaptchaVerifier,
      useFactory: (config: AppConfig): CaptchaVerifier =>
        createCaptchaVerifier(config.values.captcha),
      inject: [AppConfig],
    },
    {
      provide: TokenIssuer,
      useFactory: (config: AppConfig): TokenIssuer =>
        new JoseTokenIssuer(config.values.jwt.secret, config.values.jwt.ttlSeconds),
      inject: [AppConfig],
    },
    {
      provide: TokenVerifier,
      useFactory: (config: AppConfig): TokenVerifier =>
        new JoseTokenVerifier(config.values.jwt.secret),
      inject: [AppConfig],
    },
    {
      provide: IssueAccessToken,
      useFactory: (
        captcha: CaptchaVerifier,
        accounts: UserAccountRepository,
        passwords: PasswordHasher,
        tokens: TokenIssuer,
      ): IssueAccessToken => new IssueAccessToken(captcha, accounts, passwords, tokens),
      inject: [CaptchaVerifier, UserAccountRepository, PasswordHasher, TokenIssuer],
    },
    {
      provide: APP_GUARD,
      useFactory: (reflector: Reflector, tokens: TokenVerifier): JwtGuard =>
        new JwtGuard(reflector, tokens),
      inject: [Reflector, TokenVerifier],
    },
    {
      provide: APP_GUARD,
      useFactory: (reflector: Reflector): RolesGuard => new RolesGuard(reflector),
      inject: [Reflector],
    },
  ],
})
export class AuthModule {}
