import type { Namespace } from '@/lib/i18n/config';

/** The `story` texts neither the map library nor the map editor reads */
export const MAPS_DROP = [
    'scenario',
    'scenarioGraph',
    'show',
    'acquaintances',
    'world',
    'music',
    'quests',
    'rest',
] as const satisfies readonly Namespace[];

export const MAP_EDITOR_DROP = [
    ...MAPS_DROP,
    'contentCopy',
] as const satisfies readonly Namespace[];

export const GRAPH_DROP = [
    'show',
    'acquaintances',
    'world',
    'music',
    'maps',
    'tileLabels',
    'quests',
    'rest',
    'contentCopy',
    'campaigns',
] as const satisfies readonly Namespace[];

export const MUSIC_DROP = [
    'scenario',
    'scenarioGraph',
    'show',
    'acquaintances',
    'world',
    'maps',
    'tileLabels',
    'quests',
    'rest',
] as const satisfies readonly Namespace[];
