import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../../shared/application/auth/public.decorator.ts';
import { ApiProblemResponses } from '../../shared/application/http/openapi/api-problem-responses.decorator.ts';
import type { AccessToken } from '../domain/access-token.type.ts';
import { IssueAccessToken } from '../domain/issue-access-token.use-case.ts';
import { LoginRateLimited } from './login-rate-limited.decorator.ts';
import { TokenRequestDto } from './token-request.dto.ts';
import { TokenResponseDto } from './token-response.dto.ts';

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
    400: 'Malformed credentials.',
    401: 'Invalid email or password.',
    429: 'Too many attempts from this address, or for this e-mail from this address.',
    500: 'Unexpected error.',
  })
  token(@Body() credentials: TokenRequestDto): Promise<AccessToken> {
    return this.issueAccessToken.execute(credentials);
  }
}
