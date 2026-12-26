import type { Scale, ScaleThreshold } from './schema';

import { WORLD_SESSION_COLORS } from '@/lib/constants/campaign/world';

export const SCALE_STARTER_IDS = [
    'fatigue',
    'psyche',
    'disease',
    'blank',
] as const;

export type ScaleStarterId = (typeof SCALE_STARTER_IDS)[number];

/** Keys under `rulesBuilder.scales.starters`; a blank scale takes `newName` */
export type ScaleStarterKey =
    | `starters.${Exclude<ScaleStarterId, 'blank'>}.${'name' | 'description'}`
    | 'starters.fatigue.thresholds.tired'
    | 'starters.psyche.thresholds.shaken'
    | 'starters.psyche.thresholds.edge'
    | 'starters.disease.thresholds.ill'
    | 'starters.disease.thresholds.grave'
    | 'newName';

type Translate = (key: ScaleStarterKey) => string;

const penalty = (
    stat: 'attackBonus' | 'savingThrow',
    flat: number
): ScaleThreshold['effects'][number] => ({ kind: 'modifyStat', stat, flat });

const base = (color: number) => ({
    enabled: true,
    color: WORLD_SESSION_COLORS[color],
    appliesTo: 'all' as const,
    visibleTo: 'allies' as const,
    keep: 'always' as const,
    fear: false,
});

const BUILDERS: Record<ScaleStarterId, (t: Translate) => Scale> = {
    fatigue: (t) => ({
        ...base(0),
        id: 'fatigue',
        name: t('starters.fatigue.name'),
        description: t('starters.fatigue.description'),
        min: 0,
        max: 6,
        start: 0,
        recovery: [{ on: 'longRest', to: -1 }],
        thresholds: [
            {
                id: 'tired',
                name: t('starters.fatigue.thresholds.tired'),
                when: 'atLeast',
                value: 3,
                effects: [penalty('attackBonus', -2)],
            },
        ],
    }),
    psyche: (t) => ({
        ...base(4),
        id: 'psyche',
        name: t('starters.psyche.name'),
        description: t('starters.psyche.description'),
        min: 0,
        max: 10,
        start: 10,
        recovery: [{ on: 'longRest', to: 1 }],
        thresholds: [
            {
                id: 'shaken',
                name: t('starters.psyche.thresholds.shaken'),
                when: 'atMost',
                value: 5,
                effects: [penalty('attackBonus', -1)],
            },
            {
                id: 'edge',
                name: t('starters.psyche.thresholds.edge'),
                when: 'atMost',
                value: 2,
                effects: [penalty('savingThrow', -2)],
            },
        ],
    }),
    disease: (t) => ({
        ...base(3),
        id: 'disease',
        name: t('starters.disease.name'),
        description: t('starters.disease.description'),
        min: 0,
        max: 5,
        start: 0,
        recovery: [{ on: 'day', to: 1 }],
        thresholds: [
            {
                id: 'ill',
                name: t('starters.disease.thresholds.ill'),
                when: 'atLeast',
                value: 2,
                effects: [penalty('savingThrow', -1)],
            },
            {
                id: 'grave',
                name: t('starters.disease.thresholds.grave'),
                when: 'atLeast',
                value: 4,
                effects: [penalty('attackBonus', -2)],
            },
        ],
    }),
    blank: (t) => ({
        ...base(5),
        id: 'scale',
        name: t('newName'),
        min: 0,
        max: 10,
        start: 0,
        keep: 'battle',
        recovery: [],
        thresholds: [],
    }),
};

/** A new scale from a starter, with an id nothing else uses */
export function buildStarter(
    starter: ScaleStarterId,
    translate: Translate,
    taken: ReadonlySet<string>
): Scale {
    const scale = BUILDERS[starter](translate);

    let id = scale.id;

    for (let n = 2; taken.has(id); n++) id = `${scale.id.slice(0, 21)}_${n}`;

    return { ...scale, id };
}
