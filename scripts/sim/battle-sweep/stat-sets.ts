import { moduleVocab } from '@/lib/utils/rules/systems/vocab';

export const CAPPED_STATS = new Map(
    moduleVocab('abilityStats')
        .filter((s) => s.capped)
        .map((s) => [s.id, s.defaultValue ?? 1])
);

export const AREA_STATS = new Set(
    moduleVocab('abilityStats')
        .filter((s) => s.areaOk)
        .map((s) => s.id)
);

export const TARGET_STATS = new Set([
    ...CAPPED_STATS.keys(),
    'minTargets',
    'maxTargets',
]);
