/** Any class a configuration section is provided as: its token in the Nest container. */
export type ConfigSectionClass<T extends object> = abstract new (...args: never[]) => T;

/** One validated section of the configuration and the class it is injected as. */
export type ConfigSection<T extends object = object> = {
  provide: ConfigSectionClass<T>;
  useValue: T;
};
