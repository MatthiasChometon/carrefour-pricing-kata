import { useFormatter, useTranslations } from 'next-intl';
import type { ApiResult } from '@/shared/api/api-result';
import { Link } from '@/shared/i18n/navigation';
import { ErrorState } from '@/shared/ui/state/error-state';
import { Pagination } from '@/shared/ui/pagination';
import type { RuleHistoryEntry, RuleHistoryPage } from '../../data/pricing-rule.type';
import type { RuleCatalog } from '../../display/rule-catalog.type';
import { FieldChangeValue } from './field-change-value';
import { useFieldLabel } from './use-field-label';

const DATE_TIME = { dateStyle: 'medium', timeStyle: 'medium' } as const;

const USER_ID = /^\d+$/;

/**
 * Who created and changed the rule and its time windows, newest first, in Paris time: the values
 * a creation set, a change's old and new values, the values a deletion removed. A history that
 * cannot be read leaves the rule shown, with a retry in its place; a page past the end says so
 * and links the first one.
 */
export const RuleHistorySection = ({
  ruleId,
  history,
  catalog,
}: {
  ruleId: number;
  history: ApiResult<RuleHistoryPage>;
  catalog: RuleCatalog;
}): React.JSX.Element => {
  const t = useTranslations('Rules.history');
  const format = useFormatter();
  const fieldLabel = useFieldLabel();
  const whatOf = (entry: RuleHistoryEntry): string => {
    const what: Record<RuleHistoryEntry['subject'], Record<RuleHistoryEntry['action'], string>> = {
      rule: { created: t('ruleCreated'), updated: t('ruleUpdated'), deleted: t('ruleDeleted') },
      time_window: {
        created: t('windowCreated'),
        updated: t('windowUpdated'),
        deleted: t('windowDeleted'),
      },
    };
    return what[entry.subject][entry.action];
  };
  const whoOf = (actor: string | null): string => {
    if (actor === null) {
      return t('unknownActor');
    }
    return USER_ID.test(actor) ? t('user', { id: actor }) : actor;
  };
  return (
    <section aria-labelledby="rule-history-title" className="grid gap-3">
      <h2 id="rule-history-title" className="font-medium">
        {t('title')}
      </h2>
      {!history.ok ? (
        <ErrorState
          title={t('loadErrorTitle')}
          description={t('loadErrorDescription')}
          reference={history.problem.correlationId}
        />
      ) : history.data.total === 0 ? (
        <p className="text-sm">{t('empty')}</p>
      ) : history.data.items.length === 0 ? (
        <p className="text-sm">
          {t('pastEnd')}{' '}
          <Link href={`/rules/${String(ruleId)}`} className="font-medium underline">
            {t('firstPage')}
          </Link>
        </p>
      ) : (
        <>
          <ol aria-label={t('label')} className="grid">
            {history.data.items.map((entry, index) => (
              <li
                key={`${entry.at}-${String(index)}`}
                className="grid gap-1 border-b py-3 text-sm first:pt-0 last:border-b-0"
              >
                {/* A fixed width, the longest date's: its masked screenshot box never moves. */}
                <time
                  dateTime={entry.at}
                  className="inline-block w-56 text-muted-foreground tabular-nums"
                >
                  {format.dateTime(new Date(entry.at), DATE_TIME)}
                </time>
                <p>
                  <span className="font-medium">{whatOf(entry)}</span>{' '}
                  {t('by', { who: whoOf(entry.actor) })}
                </p>
                {entry.changes.length === 0 ? (
                  <p className="text-muted-foreground">{t('noChange')}</p>
                ) : (
                  <ul className="grid gap-1">
                    {entry.changes.map((change) => (
                      <li key={change.field}>
                        <span className="text-muted-foreground">
                          {fieldLabel(change.field)}
                          {t('separator')}
                        </span>
                        {entry.action !== 'created' && (
                          <FieldChangeValue
                            field={change.field}
                            value={change.from}
                            catalog={catalog}
                          />
                        )}
                        {entry.action === 'updated' && (
                          <>
                            <span aria-hidden="true"> → </span>
                            <span className="sr-only"> {t('becomes')} </span>
                          </>
                        )}
                        {entry.action !== 'deleted' && (
                          <FieldChangeValue
                            field={change.field}
                            value={change.to}
                            catalog={catalog}
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
          <Pagination
            page={history.data.page}
            pageCount={Math.ceil(history.data.total / history.data.pageSize)}
            hrefOf={(page) => ({
              pathname: `/rules/${String(ruleId)}`,
              query: page === 1 ? {} : { historyPage: String(page) },
            })}
          />
        </>
      )}
    </section>
  );
};
