import 'server-only';
import { getSession } from '@/shared/session/session';
import { canWriteRules } from './can-write-rules';

/**
 * Re-checks the role inside a Server Action: hiding a button is not a permission, and an action
 * can be called without its button. A refused call never reaches the API.
 */
export const isRuleWriter = async (): Promise<boolean> => canWriteRules((await getSession())?.role);
