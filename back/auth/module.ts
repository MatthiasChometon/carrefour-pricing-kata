import { Module } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import pg from 'pg';
import { ConstraintProblems } from '../shared/application/http/problem-details/constraint-problems/constraint-problems.ts';
import { AuthController } from './application/controller.ts';
import { LOGIN_THROTTLERS } from './application/login-rate-limit/auth-rate-limit.constants.ts';
import { AUTH_CONSTRAINT_PROBLEMS } from './application/auth-constraint-problems.constants.ts';
import { JwtGuard } from './application/access-control/bearer/jwt.guard.ts';
import { RolesGuard } from './application/access-control/roles/roles.guard.ts';
import { CaptchaVerifier } from './domain/captcha/captcha-verifier.ts';
import { IssueAccessToken } from './domain/issue-access-token.use-case.ts';
import { PasswordHasher } from './domain/account/password-hasher.ts';
import { TokenIssuer } from './domain/token/token-issuer.ts';
import { TokenVerifier } from './domain/token/token-verifier.ts';
import { UserAccountRepository } from './domain/account/user-account-repository.ts';
import { AuthConfig } from './infrastructure/config/auth-config.ts';
import { createCaptchaVerifier } from './infrastructure/captcha/create-captcha-verifier.ts';
import { JoseTokenIssuer } from './infrastructure/jwt/jose-token-issuer.ts';
import { JoseTokenVerifier } from './infrastructure/jwt/jose-token-verifier.ts';
import { PgUserAccountRepository } from './infrastructure/account/pg-user-account-repository.ts';
import { ScryptPasswordHasher } from './infrastructure/password/scrypt-password-hasher.ts';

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
      useFactory: (config: AuthConfig): CaptchaVerifier =>
        createCaptchaVerifier(config.values.captcha),
      inject: [AuthConfig],
    },
    {
      provide: TokenIssuer,
      useFactory: (config: AuthConfig): TokenIssuer =>
        new JoseTokenIssuer(config.values.jwt.secret, config.values.jwt.ttlSeconds),
      inject: [AuthConfig],
    },
    {
      provide: TokenVerifier,
      useFactory: (config: AuthConfig): TokenVerifier =>
        new JoseTokenVerifier(config.values.jwt.secret),
      inject: [AuthConfig],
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
export class AuthModule {
  /** The login brakes, composed by the root ThrottlerModule next to the global limit. */
  static readonly THROTTLERS = LOGIN_THROTTLERS;

  constructor(constraints: ConstraintProblems) {
    constraints.register(AUTH_CONSTRAINT_PROBLEMS);
  }
}
