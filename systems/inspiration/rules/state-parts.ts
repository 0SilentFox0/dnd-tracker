import { INSPIRATION } from './ext-codec';

import type { PersistPart, StoredPart } from '@/lib/utils/rules/systems/types';

/** Inspiration comes into the battle only as `true` */
export const inspirationFromStored: StoredPart = (p, { stored, rules }) =>
    rules.outOfCombat.inspiration && stored.inspiration === true
        ? INSPIRATION.with(p, { ...INSPIRATION.of(p), available: true })
        : p;

export const inspirationPersist: PersistPart = ({ participant, rules }, acc) =>
    rules.outOfCombat.inspiration && INSPIRATION.of(participant)?.spent
        ? { ...acc, clearInspiration: true }
        : acc;
