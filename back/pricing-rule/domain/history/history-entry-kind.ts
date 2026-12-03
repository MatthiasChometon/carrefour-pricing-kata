/** What an entry changed: the rule itself, or one of its time windows. */
export const HISTORY_SUBJECTS = ['rule', 'time_window'] as const;

export type HistorySubject = (typeof HISTORY_SUBJECTS)[number];

export const HISTORY_ACTIONS = ['created', 'updated', 'deleted'] as const;

export type HistoryAction = (typeof HISTORY_ACTIONS)[number];
