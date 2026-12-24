import {
    moduleVocab,
    type ModuleVocabId,
} from '@/lib/utils/rules/systems/vocab';

export type ModuleCombatStat = ModuleVocabId<'combatStats'>;

/** Module stats a response still copies into `combatStats` (see `columnMirror`) */
export const MODULE_COMBAT_STATS: readonly ModuleCombatStat[] = moduleVocab(
    'combatStats'
).map((e) => e.id as ModuleCombatStat);

/** Module keys of `combatStats` that players receive as they are */
export const PUBLIC_MODULE_STATS: readonly string[] = moduleVocab(
    'combatStats'
).flatMap((e) => [...(e.hidden ? [] : [e.id]), ...(e.legacyPublic ?? [])]);

/** Stats an opponent never sees, with the value they read as in the projection */
export const NEUTRAL_HIDDEN_STATS: Partial<Record<ModuleCombatStat, number>> =
    Object.fromEntries(
        moduleVocab('combatStats')
            .filter((e) => e.hidden)
            .map((e) => [e.id, e.neutral ?? 0])
    );
