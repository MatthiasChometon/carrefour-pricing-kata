import { join } from 'node:path';

export const repositoryRoot = (): string => join(import.meta.dirname, '..', '..');

export const backDirectory = (): string => join(repositoryRoot(), 'back');

export const frontDirectory = (): string => join(repositoryRoot(), 'front');
