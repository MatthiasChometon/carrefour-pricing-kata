import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../auth/public.ts';
import { ApiProblemResponses } from '../../shared/application/http/openapi/api-problem-responses.decorator.ts';
import { QuoteBasket } from '../domain/quote-basket.use-case.ts';
import { QuoteRequestDto } from './dto/quote-request.dto.ts';
import { QuoteResponseDto } from './dto/quote-response.dto.ts';
import type { QuoteResponse } from './quote-response.type.ts';
import { toQuoteRequest } from './to-quote-request.ts';
import { toQuoteResponse } from './to-quote-response.ts';

/**
 * The back-office basket simulator: prices a basket with the rules in force, for a segment at an
 * instant. A POST because the basket is a body, but read-only: nothing is stored or audited.
 */
@ApiTags('quotes')
@Controller('quotes')
export class QuoteController {
  constructor(private readonly quoteBasket: QuoteBasket) {}

  @Post()
  @Roles('pricing_manager', 'data_analyst')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Prices a basket, line by line',
    description:
      'Prices each line on its own with the rules in force for its product or its category ' +
      '(ADR 0013). A buy X get Y rule counts the units of that line only: a category "buy 2 ' +
      'get 1" never combines two different products. Between competing rules the highest ' +
      'priority wins, even when it gives a smaller discount.',
  })
  @ApiOkResponse({
    description: 'Every line with the rules applied to it (ADR 0013), and the basket totals.',
    type: QuoteResponseDto,
  })
  @ApiProblemResponses({
    400: 'Malformed body: no line or more than 100, a repeated productId, a quantity out of 1..999.',
    422: 'Unknown products, all listed (unknown_products), or unknown segment (unknown_segment).',
    429: 'Too many requests.',
  })
  async quote(@Body() body: QuoteRequestDto): Promise<QuoteResponse> {
    return toQuoteResponse(await this.quoteBasket.execute(toQuoteRequest(body)));
  }
}
