import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import {
  ApiBody,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Actor } from '../../shared/application/http/access-control/actor.decorator.ts';
import { Roles } from '../../auth/public.ts';
import { ApiIdParam } from '../../shared/application/http/openapi/api-id-param.decorator.ts';
import { ApiProblemResponses } from '../../shared/application/http/openapi/api-problem-responses.decorator.ts';
import { DiscriminatedBodyPipe } from '../../shared/application/http/validation/discriminated-body.pipe.ts';
import { IdParam } from '../../shared/application/http/validation/id-param/id-param.decorator.ts';
import { ChangePricingRuleStatus } from '../domain/status/change-pricing-rule-status.use-case.ts';
import { CreatePricingRule } from '../domain/create-pricing-rule.use-case.ts';
import { DeletePricingRule } from '../domain/delete-pricing-rule.use-case.ts';
import { GetPricingRule } from '../domain/get-pricing-rule.use-case.ts';
import { ListPricingRules } from '../domain/listing/list-pricing-rules.use-case.ts';
import { GetRuleShadowing } from '../domain/shadowing/get-rule-shadowing.use-case.ts';
import { GetRuleHistory } from '../domain/history/get-rule-history.use-case.ts';
import { UpdatePricingRule } from '../domain/editing/update-pricing-rule.use-case.ts';
import {
  CREATE_PRICING_RULE_VARIANTS,
  type CreatePricingRuleDto,
} from './dto/create/create-pricing-rule.dto.ts';
import { ChangePricingRuleStatusDto } from './dto/change-pricing-rule-status.dto.ts';
import { RuleHistoryQueryDto } from './dto/history/rule-history-query.dto.ts';
import { ListPricingRulesQueryDto } from './dto/list-pricing-rules-query.dto.ts';
import { RuleHistoryPageDto } from './dto/response/history/rule-history-page.dto.ts';
import { PricingRulePageDto } from './dto/response/pricing-rule-page.dto.ts';
import { UpdatePricingRuleBaseDto } from './dto/update/update-pricing-rule-base.dto.ts';
import {
  UPDATE_PRICING_RULE_VARIANTS,
  type UpdatePricingRuleDto,
} from './dto/update/update-pricing-rule.dto.ts';
import {
  CREATE_PRICING_RULE_SCHEMA,
  PRICING_RULE_DETAIL_SCHEMA,
  PRICING_RULE_EXTRA_MODELS,
  PRICING_RULE_SCHEMA,
  UPDATE_PRICING_RULE_SCHEMA,
} from './openapi/pricing-rule-schemas.ts';
import type {
  PricingRuleDetailResponse,
  PricingRulePageResponse,
  PricingRuleResponse,
} from './mapping/pricing-rule-response.type.ts';
import type { RuleHistoryPageResponse } from './mapping/history/rule-history-response.type.ts';
import { toHistoryQuery } from './mapping/history/to-history-query.ts';
import { toRuleHistoryPageResponse } from './mapping/history/to-rule-history-response.ts';
import { RESOURCE_PATH } from './resource-path.constants.ts';
import { toDefinitionInput } from './mapping/to-definition-input.ts';
import { toListQuery } from './mapping/to-list-query.ts';
import { toPatch } from './mapping/to-patch.ts';
import {
  toPricingRuleDetailResponse,
  toPricingRulePageResponse,
  toPricingRuleResponse,
} from './mapping/to-pricing-rule-response.ts';

/**
 * Shape errors (unknown or mismatched fields, wrong types) answer 400; well-formed values that
 * break a business rule answer 422, like a target that does not exist.
 */
@ApiTags('pricing-rules')
@ApiExtraModels(...PRICING_RULE_EXTRA_MODELS)
@Controller(RESOURCE_PATH)
export class PricingRuleController {
  constructor(
    private readonly createRule: CreatePricingRule,
    private readonly listRules: ListPricingRules,
    private readonly getRule: GetPricingRule,
    private readonly updateRule: UpdatePricingRule,
    private readonly changeStatus: ChangePricingRuleStatus,
    private readonly deleteRule: DeletePricingRule,
    private readonly getShadowing: GetRuleShadowing,
    private readonly getHistory: GetRuleHistory,
  ) {}

  @Post()
  @Roles('pricing_manager')
  @ApiBody({ schema: CREATE_PRICING_RULE_SCHEMA })
  @ApiCreatedResponse({
    description: 'Created as a draft; `Location` points to the new rule.',
    schema: PRICING_RULE_SCHEMA,
  })
  @ApiProblemResponses({
    400: 'Malformed body, unknown field or field of another kind.',
    422:
      'A value breaks a business rule, or the target or segment does not exist ' +
      '(unknown_product, unknown_category, unknown_segment).',
    429: 'Too many requests.',
  })
  async create(
    @Body(new DiscriminatedBodyPipe('kind', CREATE_PRICING_RULE_VARIANTS))
    body: CreatePricingRuleDto,
    @Actor() actor: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<PricingRuleResponse> {
    const rule = await this.createRule.execute(toDefinitionInput(body), actor);
    response.location(`/${RESOURCE_PATH}/${String(rule.id)}`);
    return toPricingRuleResponse(rule);
  }

  @Get()
  @Roles('pricing_manager', 'data_analyst')
  @ApiOkResponse({ type: PricingRulePageDto })
  @ApiProblemResponses({ 400: 'Invalid filter or page.', 429: 'Too many requests.' })
  async list(@Query() query: ListPricingRulesQueryDto): Promise<PricingRulePageResponse> {
    return toPricingRulePageResponse(await this.listRules.execute(toListQuery(query)));
  }

  @Get(':id')
  @ApiIdParam()
  @Roles('pricing_manager', 'data_analyst')
  @ApiOkResponse({
    description: 'The rule and the active rules that can keep it off a line (ADR 0028).',
    schema: PRICING_RULE_DETAIL_SCHEMA,
  })
  @ApiProblemResponses({ 400: 'Invalid id.', 404: 'No such rule.', 429: 'Too many requests.' })
  async get(@IdParam() id: number): Promise<PricingRuleDetailResponse> {
    const rule = await this.getRule.execute(id);
    return toPricingRuleDetailResponse(rule, await this.getShadowing.execute(id));
  }

  @Get(':id/history')
  @ApiIdParam()
  @Roles('pricing_manager', 'data_analyst')
  @ApiOkResponse({
    description:
      'Who created and changed the rule and its time windows, newest first. A deleted draft ' +
      'keeps its history, its deletion first (ADR 0028).',
    type: RuleHistoryPageDto,
  })
  @ApiProblemResponses({
    400: 'Invalid id or page.',
    404: 'No such rule, now or before.',
    429: 'Too many requests.',
  })
  async history(
    @IdParam() id: number,
    @Query() query: RuleHistoryQueryDto,
  ): Promise<RuleHistoryPageResponse> {
    return toRuleHistoryPageResponse(await this.getHistory.execute(toHistoryQuery(id, query)));
  }

  @Patch(':id')
  @ApiIdParam()
  @Roles('pricing_manager')
  @ApiBody({ schema: UPDATE_PRICING_RULE_SCHEMA })
  @ApiOkResponse({ description: 'The rule at its next version.', schema: PRICING_RULE_SCHEMA })
  @ApiProblemResponses({
    400: 'Malformed body, missing version, unknown field or field of another kind.',
    404: 'No such rule.',
    409: 'The rule is archived, or changed since `version` was read.',
    422:
      'A value breaks a business rule, or the target or segment does not exist ' +
      '(unknown_product, unknown_category, unknown_segment).',
    429: 'Too many requests.',
  })
  async update(
    @IdParam() id: number,
    @Body(new DiscriminatedBodyPipe('kind', UPDATE_PRICING_RULE_VARIANTS, UpdatePricingRuleBaseDto))
    body: UpdatePricingRuleDto,
    @Actor() actor: string,
  ): Promise<PricingRuleResponse> {
    return toPricingRuleResponse(await this.updateRule.execute(id, toPatch(body), actor));
  }

  @Post(':id/activate')
  @ApiIdParam()
  @Roles('pricing_manager')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    description:
      'The rule, now active, and the active rules that can keep it off a line (ADR 0028): a ' +
      'warning, never a refusal.',
    schema: PRICING_RULE_DETAIL_SCHEMA,
  })
  @ApiProblemResponses({
    400: 'Invalid id or version.',
    404: 'No such rule.',
    409: 'Only a draft can be activated, at the `version` last read.',
    422: 'The end of validity of the rule is already past (pricing_rule_expired).',
    429: 'Too many requests.',
  })
  async activate(
    @IdParam() id: number,
    @Body() body: ChangePricingRuleStatusDto,
    @Actor() actor: string,
  ): Promise<PricingRuleDetailResponse> {
    // Read before the write: a failing read then leaves the rule a draft, never an activation
    // already committed but answered by an error. Only the status of the rule changes, which the
    // warning does not read (ADR 0028).
    const shadowing = await this.getShadowing.execute(id);
    const rule = await this.changeStatus.execute(id, 'active', body.version, actor);
    return toPricingRuleDetailResponse(rule, shadowing);
  }

  @Post(':id/archive')
  @ApiIdParam()
  @Roles('pricing_manager')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'The rule, now archived.', schema: PRICING_RULE_SCHEMA })
  @ApiProblemResponses({
    400: 'Invalid id or version.',
    404: 'No such rule.',
    409: 'The rule is already archived, or changed since `version` was read.',
    429: 'Too many requests.',
  })
  async archive(
    @IdParam() id: number,
    @Body() body: ChangePricingRuleStatusDto,
    @Actor() actor: string,
  ): Promise<PricingRuleResponse> {
    return toPricingRuleResponse(
      await this.changeStatus.execute(id, 'archived', body.version, actor),
    );
  }

  @Delete(':id')
  @ApiIdParam()
  @Roles('pricing_manager')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The unused draft is gone.' })
  @ApiProblemResponses({
    400: 'Invalid id.',
    404: 'No such rule.',
    409: 'Only a draft no sale used can be deleted: archive it instead (ADR 0012).',
    429: 'Too many requests.',
  })
  async delete(@IdParam() id: number, @Actor() actor: string): Promise<void> {
    await this.deleteRule.execute(id, actor);
  }
}
