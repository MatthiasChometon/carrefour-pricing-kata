import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { CustomerSegment } from '@/shared/catalog/catalog.type';
import { useSegmentName } from '@/shared/catalog/use-segment-name';
import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import { NativeSelect } from '@/shared/ui/native-select';
import { DEFAULT_SEGMENT, type SimulationFieldErrors } from './validation/simulation-form';

/**
 * Who buys and when: the customer segment and the instant the basket is priced at. Controlled,
 * since React resets the uncontrolled fields of a form after its action has run.
 */
export const ContextFieldset = ({
  segments,
  now,
  errors,
}: {
  segments: readonly CustomerSegment[];
  now: string;
  errors: SimulationFieldErrors;
}): React.JSX.Element => {
  const t = useTranslations('Simulator');
  const segmentName = useSegmentName(segments);
  const [segmentCode, setSegmentCode] = useState(DEFAULT_SEGMENT);
  const [at, setAt] = useState(now);
  return (
    <fieldset className="grid gap-4">
      <legend className="mb-2 font-medium">{t('context')}</legend>
      <FormField id="simulator-segment" label={t('segment')}>
        {(control) => (
          <NativeSelect
            {...control}
            name="segmentCode"
            value={segmentCode}
            onChange={(event) => {
              setSegmentCode(event.target.value);
            }}
          >
            {segments.map((segment) => (
              <option key={segment.code} value={segment.code}>
                {segmentName(segment.code)}
              </option>
            ))}
          </NativeSelect>
        )}
      </FormField>
      <FormField
        id="simulator-at"
        label={t('at')}
        hint={t('atHint')}
        error={errors.at === undefined ? undefined : t('errors.atInvalid')}
      >
        {(control) => (
          <Input
            {...control}
            type="datetime-local"
            name="at"
            value={at}
            onChange={(event) => {
              setAt(event.target.value);
            }}
          />
        )}
      </FormField>
    </fieldset>
  );
};
