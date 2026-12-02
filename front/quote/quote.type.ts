import type { components } from '@/shared/api/schema';

export type QuoteRequest = components['schemas']['QuoteRequestDto'];

export type Quote = components['schemas']['QuoteResponseDto'];

export type QuoteLine = components['schemas']['QuoteLineResponseDto'];

export type AppliedRule = components['schemas']['AppliedRuleResponseDto'];
