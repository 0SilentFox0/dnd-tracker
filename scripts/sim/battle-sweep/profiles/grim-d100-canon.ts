import type { SweepProfile } from './types';

const CASTER = { skillAdvances: { 'language:magick': 20 } };

/** Momentum per fighter, extended Fear, frenzy, dispel reactions and canon magic exist only in this edition */
export const GRIM_CANON_PROFILE: SweepProfile = {
    key: 'grim-d100+canon',
    template: 'grim-d100',
    judge: 'server',
    source: { kind: 'template', importIfMissing: true },
    modes: ['sweep', 'system', 'modules'],
    maxBattles: 5,
    unitsPerBattle: 6,
    heroCount: 4,
    heroLevel: 1,
    rules: { modules: [], patch: { edition: { preset: 'canon5e' } } },
    activeAtZeroHp: true,
    heroCharacteristics: [
        CASTER,
        {
            ...CASTER,
            corruption: {
                points: 4,
                mutations: [
                    {
                        id: 'sweep-mutation',
                        at: '2026-12-01T00:00:00.000Z',
                        kind: 'physical',
                        roll: 1,
                        text: 'Horns',
                        effects: [
                            { type: 'characteristic', key: 'ws', amount: -5 },
                            { type: 'maxWounds', amount: -1 },
                        ],
                    },
                ],
            },
        },
    ],
};
