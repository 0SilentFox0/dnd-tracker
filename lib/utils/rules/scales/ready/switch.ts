import type { ReadyScaleId } from './ids';

/**
 * Ready scales that take their module over: campaigns are seeded with them and the stored names of the module are
 * translated. Empty while that module still exists; the step that removes the module lists `courage` here.
 */
export const TAKEN_OVER: readonly ReadyScaleId[] = [];
