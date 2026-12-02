import { useTranslations } from 'next-intl';

/** Line samples drawn like the chart's: the series differ by dash and marker, not by colour only. */
export const TrendLegend = (): React.JSX.Element => {
  const t = useTranslations('Reports.trend');
  return (
    <ul className="flex flex-wrap gap-4 text-sm" aria-hidden="true">
      <li className="flex items-center gap-2">
        <svg width="32" height="12" viewBox="0 0 32 12">
          <line x1="0" y1="6" x2="32" y2="6" stroke="var(--chart-1)" strokeWidth="2" />
          <circle cx="16" cy="6" r="3.5" fill="var(--chart-1)" />
        </svg>
        {t('revenue')}
      </li>
      <li className="flex items-center gap-2">
        <svg width="32" height="12" viewBox="0 0 32 12">
          <line
            x1="0"
            y1="6"
            x2="32"
            y2="6"
            stroke="var(--chart-2)"
            strokeWidth="2"
            strokeDasharray="6 4"
          />
          <circle
            cx="16"
            cy="6"
            r="3.5"
            fill="var(--background)"
            stroke="var(--chart-2)"
            strokeWidth="2"
          />
        </svg>
        {t('discount')}
      </li>
    </ul>
  );
};
