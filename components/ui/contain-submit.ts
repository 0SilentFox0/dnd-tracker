import type { FormEvent } from 'react';

/** For the content of a portal: React bubbles a submit through the component tree into the form around the portal. */
export const containSubmit = (e: FormEvent) => e.stopPropagation();
