export abstract class DatabaseProbe {
  abstract isReachable(): Promise<boolean>;
}
