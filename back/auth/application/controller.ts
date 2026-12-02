import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Public } from '../../shared/application/http/access-control/public.decorator.ts';
import { findClientIp } from '../../shared/application/http/client-ip/client-ip.store.ts';
import { ApiProblemResponses } from '../../shared/application/http/openapi/api-problem-responses.decorator.ts';
import { IssueAccessToken } from '../domain/issue-access-token.use-case.ts';
import { LoginRateLimited } from './login-rate-limit/login-rate-limited.decorator.ts';
import { toTokenResponse } from './token/to-token-response.ts';
import { TokenRequestDto } from './token/token-request.dto.ts';
import { TokenResponseDto } from './token/token-response.dto.ts';
import type { TokenResponse } from './token/token-response.type.ts';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly issueAccessToken: IssueAccessToken) {}

  @Post('token')
  @Public()
  @HttpCode(HttpStatus.OK)
  @LoginRateLimited()
  @ApiOkResponse({ type: TokenResponseDto })
  @ApiProblemResponses({
    400: 'Malformed credentials, or no captcha token.',
    401: 'Invalid email or password.',
    422: 'The captcha token was refused (`captcha_failed`): solve the challenge again.',
    429: 'Too many attempts from this address, or for this e-mail from this address.',
    500: 'Unexpected error.',
    503: 'The captcha check is unavailable (`captcha_unavailable`, with `Retry-After`); the login fails closed.',
  })
  async token(@Body() body: TokenRequestDto, @Req() request: Request): Promise<TokenResponse> {
    const issued = await this.issueAccessToken.execute({
      email: body.email,
      password: body.password,
      captchaToken: body.captchaToken,
      remoteIp: findClientIp(request),
    });
    return toTokenResponse(issued);
  }
}
