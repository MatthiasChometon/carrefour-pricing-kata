'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { dateOfIsoWeekday, ISO_WEEKDAYS, WEEKDAY_FORMAT } from '@/shared/format/weekday';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { NativeSelect } from '@/shared/ui/native-select';
import type { WindowValues } from '../values/rule-form-values';

type Row = WindowValues & { key: number };

const NEW_WINDOW: WindowValues = { isoWeekday: '1', startsAt: '09:00', endsAt: '12:00' };

/**
 * The weekly time windows as rows of weekday, start and end (posted as repeated fields). Adding a
 * row focuses its weekday; removing one focuses the add button.
 */
export const TimeWindowsField = ({
  windows,
  error,
}: {
  windows: readonly WindowValues[];
  error: string | undefined;
}): React.JSX.Element => {
  const t = useTranslations('Rules.form');
  const format = useFormatter();
  const nextKey = useRef(windows.length);
  const [rows, setRows] = useState<Row[]>(() => windows.map((window, key) => ({ ...window, key })));
  const addButton = useRef<HTMLButtonElement>(null);
  const [focusKey, setFocusKey] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (focusKey !== undefined) {
      document.getElementById(`rule-window-${String(focusKey)}-weekday`)?.focus();
    }
  }, [focusKey]);

  return (
    <fieldset
      className="grid gap-3"
      aria-describedby={
        error === undefined ? 'rule-windows-hint' : 'rule-windows-hint rule-windows-error'
      }
    >
      <legend className="mb-1 text-sm font-medium">{t('windows')}</legend>
      <p id="rule-windows-hint" className="text-muted-foreground text-xs">
        {rows.length === 0 ? t('windowsHint') : t('windowsHintSome')}
      </p>
      {rows.map((row, index) => {
        const label = t('window', { index: index + 1 });
        const id = `rule-window-${String(row.key)}`;
        return (
          <div
            key={row.key}
            role="group"
            aria-label={label}
            className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_8rem_8rem_auto]"
          >
            <div className="col-span-2 grid gap-1.5 sm:col-span-1">
              <Label htmlFor={`${id}-weekday`}>{t('weekday')}</Label>
              <NativeSelect
                id={`${id}-weekday`}
                name="windowWeekday"
                defaultValue={row.isoWeekday}
                aria-invalid={error !== undefined}
              >
                {ISO_WEEKDAYS.map((weekday) => (
                  <option key={weekday} value={String(weekday)}>
                    {format.dateTime(dateOfIsoWeekday(weekday), WEEKDAY_FORMAT)}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-starts`}>{t('startsAt')}</Label>
              <Input
                id={`${id}-starts`}
                name="windowStartsAt"
                inputMode="numeric"
                placeholder="09:00"
                defaultValue={row.startsAt}
                aria-invalid={error !== undefined}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-ends`}>{t('endsAt')}</Label>
              <Input
                id={`${id}-ends`}
                name="windowEndsAt"
                inputMode="numeric"
                placeholder="12:00"
                defaultValue={row.endsAt}
                aria-invalid={error !== undefined}
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t('removeWindow', { index: index + 1 })}
              onClick={() => {
                setRows(rows.filter((candidate) => candidate.key !== row.key));
                addButton.current?.focus();
              }}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        );
      })}
      {error !== undefined && (
        <p id="rule-windows-error" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <Button
        ref={addButton}
        type="button"
        variant="outline"
        size="sm"
        className="w-fit"
        onClick={() => {
          const key = nextKey.current++;
          setRows([...rows, { ...NEW_WINDOW, key }]);
          setFocusKey(key);
        }}
      >
        <Plus aria-hidden="true" />
        {t('addWindow')}
      </Button>
    </fieldset>
  );
};
