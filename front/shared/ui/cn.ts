import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Joins class names and lets the last Tailwind utility of a group win. */
export const cn = (...inputs: ClassValue[]): string => twMerge(clsx(inputs));
