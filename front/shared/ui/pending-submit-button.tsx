'use client';

import { LoaderCircle } from 'lucide-react';
import { useFormStatus } from 'react-dom';
import { Button } from './button';

/**
 * The submit button of a form, showing while the form is pending (a next/form navigation to new
 * search params included) that the request runs. It stays enabled so focus never jumps away; the
 * busy state and the changed label are what assistive technologies get.
 */
export const PendingSubmitButton = ({
  label,
  pendingLabel,
}: {
  label: string;
  pendingLabel: string;
}): React.JSX.Element => {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" aria-busy={pending}>
      {pending && <LoaderCircle aria-hidden="true" className="animate-spin" />}
      {pending ? pendingLabel : label}
    </Button>
  );
};
