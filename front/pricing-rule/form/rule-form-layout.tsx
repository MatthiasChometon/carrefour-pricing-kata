import { ArrowLeft } from 'lucide-react';
import { Link } from '@/shared/i18n/navigation';
import { PageMain } from '@/shared/ui/page/page-main';

/** The frame of the create and edit pages: a way back, the title, what happens next, the form. */
export const RuleFormLayout = ({
  backHref,
  backLabel,
  title,
  description,
  children,
}: {
  backHref: string;
  backLabel: string;
  title: string;
  description: string;
  children: React.ReactNode;
}): React.JSX.Element => (
  <PageMain width="form" className="grid gap-6">
    <Link
      href={backHref}
      className="text-muted-foreground hover:text-foreground inline-flex w-fit items-center gap-1 text-sm"
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      {backLabel}
    </Link>
    <div className="grid gap-1">
      <h1 className="text-2xl font-semibold tracking-tight break-words">{title}</h1>
      <p className="text-muted-foreground text-sm">{description}</p>
    </div>
    {children}
  </PageMain>
);
