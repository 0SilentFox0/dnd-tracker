import type { SystemSelection } from './catalog';
import { compositionVocab } from './composition-vocab';
import type { VocabEntry } from './vocab';

export type DamageType = VocabEntry<'damageTypes'>;

export const damageTypesOf = (
    system: SystemSelection | undefined
): readonly DamageType[] => compositionVocab(system, 'damageTypes');

export const hasDamageType = (
    system: SystemSelection | undefined,
    id: string
): boolean => damageTypesOf(system).some((type) => type.id === id);

/** `physical` is the core's word for the whole family */
export const isPhysicalType = (
    system: SystemSelection | undefined,
    id: string
): boolean =>
    id === 'physical' ||
    damageTypesOf(system).some(
        (type) => type.id === id && type.family === 'physical'
    );
