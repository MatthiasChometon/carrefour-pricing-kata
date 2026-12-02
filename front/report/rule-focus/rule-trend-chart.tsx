'use client';

import { useFormatter, useTranslations } from 'next-intl';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { centsToEuros } from '@/shared/format/money';
import { useReducedMotion } from '@/shared/ui/use-reduced-motion';
import type { DailyRuleStats } from '../report.type';
import { TrendLegend } from './trend-legend';
import { useReportFormat } from '../format/use-report-format';

const AXIS = { stroke: 'var(--muted-foreground)', fontSize: 12 } as const;

/**
 * Revenue and discount of a rule, day by day, in euros. The chart is keyboard-navigable
 * (Recharts' accessibility layer) and the same figures are in the data table that follows it.
 */
export const RuleTrendChart = ({
  days,
  title,
}: {
  days: readonly DailyRuleStats[];
  title: string;
}): React.JSX.Element => {
  const t = useTranslations('Reports.trend');
  const format = useReportFormat();
  const formatter = useFormatter();
  const reducedMotion = useReducedMotion();
  const data = days.map((day) => ({
    day: day.day,
    revenue: centsToEuros(day.revenueCents),
    discount: centsToEuros(day.discountCents),
  }));
  const seriesName: Record<string, string> = { revenue: t('revenue'), discount: t('discount') };
  return (
    <div className="grid gap-3">
      <TrendLegend />
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} title={title} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis
              dataKey="day"
              {...AXIS}
              minTickGap={24}
              tickFormatter={(day: string) => format.day(day, 'short')}
            />
            <YAxis
              {...AXIS}
              width={64}
              tickFormatter={(euros: number) =>
                formatter.number(euros, { style: 'currency', currency: 'EUR', notation: 'compact' })
              }
            />
            <Tooltip
              labelFormatter={(day) => (typeof day === 'string' ? format.day(day) : '')}
              formatter={(value, name) => [
                format.euros(Math.round(Number(value) * 100)),
                seriesName[String(name)] ?? String(name),
              ]}
              contentStyle={{
                background: 'var(--popover)',
                border: '1px solid var(--border)',
                color: 'var(--popover-foreground)',
              }}
            />
            <Line
              dataKey="revenue"
              stroke="var(--chart-1)"
              strokeWidth={2}
              dot={{ r: 3, fill: 'var(--chart-1)' }}
              isAnimationActive={!reducedMotion}
            />
            <Line
              dataKey="discount"
              stroke="var(--chart-2)"
              strokeWidth={2}
              strokeDasharray="6 4"
              dot={{ r: 3, fill: 'var(--background)', strokeWidth: 2 }}
              isAnimationActive={!reducedMotion}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
