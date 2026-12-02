/** The console k6 provides to scripts (the k6 types leave it to the DOM or Node libraries). */
declare const console: {
  readonly log: (...data: unknown[]) => void;
  readonly warn: (...data: unknown[]) => void;
};
