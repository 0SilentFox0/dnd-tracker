import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import {
    PLAYER_VIEWER,
    redactParticipantsForViewer,
    redactPatchesForViewer,
    type Viewer,
} from '@/lib/utils/battle/view';
import { parseRules } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { RuleSystemParticipant } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';

type BattleData = BattleParticipant['battleData'];

const HOMM = parseRules({ system: { key: 'homm' } });

const DND5E = parseRules({ system: { key: 'dnd5e' } });

const WFRP = parseRules({ system: { key: 'wfrp' } });

const BARE_D20 = parseRules({ system: { key: 'd20', modules: [] } });

const SAVES = { successes: 1, failures: 2, stable: false };

const LAIR = { active: true, usedRound: 2, lastKey: 'k', baseResistances: 3 };

const d20 = (data: Record<string, unknown>): SystemSlot => ({
    key: 'd20',
    data,
});

const foe = (
    battleData: Record<string, unknown>,
    side: BattleParticipant['basicInfo']['side'] = ParticipantSide.ENEMY
): BattleParticipant => {
    const p = createMockParticipant();

    return {
        ...p,
        basicInfo: { ...p.basicInfo, id: 'foe', side, controlledBy: 'owner' },
        battleData: { ...p.battleData, ...battleData } as BattleData,
    };
};

/** One battle state as an old battle stores it and as it is stored now */
const SHAPES: Array<
    [string, Record<string, unknown>, Record<string, unknown>]
> = [
    [
        'flat fields of every module',
        {
            system: d20({
                deathSaves: SAVES,
                inspiration: true,
                inspirationSpent: true,
                attackedWithLight: true,
            }),
        },
        {
            system: d20({
                ext: {
                    deathsaves: SAVES,
                    inspiration: { available: true, spent: true },
                    offhand: { attackedWithLight: true },
                },
            }),
        },
    ],
    [
        'flat fields beside ext of other modules',
        {
            system: d20({
                attackedWithLight: true,
                ext: { lair: LAIR, morale: { cap: 2 } },
            }),
        },
        {
            system: d20({
                ext: {
                    offhand: { attackedWithLight: true },
                    lair: LAIR,
                    morale: { cap: 2 },
                },
            }),
        },
    ],
    [
        'state outside the slot',
        {
            lair: { ...LAIR, resistSpent: 1 },
            legendary: { actions: 3, actionsLeft: 1, resistLeft: 2 },
        },
        {
            system: d20({ ext: { lair: LAIR } }),
            legendary: {
                actions: 3,
                actionsLeft: 1,
                resistLeft: 2,
                resistSpent: 1,
            },
        },
    ],
    [
        'a field nobody owns',
        { system: d20({ zzz: 1, deathSaves: SAVES }) },
        { system: d20({ zzz: 1, ext: { deathsaves: SAVES } }) },
    ],
];

const player: Viewer = { ...PLAYER_VIEWER, userId: 'u1' };

const PROJECTED: Array<
    [string, Viewer, BattleParticipant['basicInfo']['side']]
> = [
    ['a stranger (public delta)', PLAYER_VIEWER, ParticipantSide.ENEMY],
    ['a player looking at an enemy', player, ParticipantSide.ENEMY],
];

const EXACT: Array<[string, Viewer, BattleParticipant['basicInfo']['side']]> = [
    ['the DM', { ...player, isDM: true }, ParticipantSide.ENEMY],
    ['the owner', { ...player, userId: 'owner' }, ParticipantSide.ENEMY],
    ['an ally', player, ParticipantSide.ALLY],
    ['seeEnemyHp', { ...player, canSeeEnemyHp: true }, ParticipantSide.ENEMY],
];

const SECRETS =
    /deathSaves|successes|inspiration|attackedWithLight|usedRound|baseResistances|resistSpent/;

afterEach(() => vi.restoreAllMocks());

describe.each([
    ['homm', HOMM],
    ['dnd5e', DND5E],
])(
    'an old battle is redacted like the same battle in ext (%s)',
    (_key, rules) => {
        describe.each(PROJECTED)('%s', (_viewer, viewer, side) => {
            it.each(SHAPES)('%s', (_shape, old, current) => {
                const [a, b] = [old, current].map(
                    (data) =>
                        redactParticipantsForViewer(
                            viewer,
                            [foe(data, side)],
                            rules
                        )[0]
                );

                expect(a).toEqual(b);
                expect(JSON.stringify(a)).not.toMatch(SECRETS);
            });

            it.each(SHAPES.filter(([, old]) => old.system))(
                'patch: %s',
                (_shape, old, current) => {
                    const [a, b] = [old, current].map(
                        ({ system }) =>
                            redactPatchesForViewer(
                                viewer,
                                [
                                    {
                                        id: 'foe',
                                        battleData: {
                                            system: system as SystemSlot,
                                        },
                                    },
                                ],
                                [foe({ system }, side)],
                                rules
                            )[0]
                    );

                    expect(a).toEqual(b);
                    expect(JSON.stringify(a)).not.toMatch(SECRETS);
                }
            );
        });

        describe.each(EXACT)(
            '%s gets the participant as stored',
            (_viewer, viewer, side) => {
                it.each(SHAPES)('%s', (_shape, old) => {
                    const all = [foe(old, side)];

                    expect(
                        redactParticipantsForViewer(viewer, all, rules)
                    ).toBe(all);
                });
            }
        );
    }
);

describe('a slot with nothing to move', () => {
    const shown = (system: SystemSlot, rules: typeof HOMM) =>
        redactParticipantsForViewer(player, [foe({ system })], rules)[0]
            .battleData.system;

    it('keeps its reference', () => {
        const empty = d20({});

        const unknown = d20({ zzz: 1 });

        expect(shown(empty, HOMM)).toBe(empty);
        expect(shown(unknown, DND5E)).toBe(unknown);
        expect(shown(unknown, BARE_D20)).toBe(unknown);
    });

    it('a participant without a slot gets none', () => {
        const [p] = redactParticipantsForViewer(player, [foe({})], HOMM);

        expect(p.battleData).not.toHaveProperty('system');
    });

    it('the flat fields of a base stay with its own redactor', () => {
        const slot = {
            key: 'wfrp',
            data: { fortune: 2, critWounds: 1, conditionTests: ['bleeding'] },
        };

        expect(shown(slot, WFRP)).toEqual({
            key: 'wfrp',
            data: { critWounds: 1, conditionTests: ['bleeding'] },
        });
    });

    it('everyone sees fear and frenzy, flat or in the ext of their module', () => {
        const psychology = {
            fear: { a: { rating: 2, sl: 1, round: 1 } },
            frenzy: true,
        };

        const current = {
            key: 'wfrp',
            data: { critWounds: 1, ext: { wfrppsychology: psychology } },
        };

        const old = { key: 'wfrp', data: { critWounds: 1, ...psychology } };

        expect(shown(old, WFRP)).toEqual(current);
        expect(shown(current, WFRP)).toEqual(current);
    });

    it('everyone sees the last cast, nobody the size of the held pool, flat or in ext', () => {
        const open = { malignant: true, lastCast: { spell: 'Bolt', sl: 2 } };

        const magic = { ...open, channelledSl: 5 };

        for (const data of [magic, { ext: { wfrpmagic: magic } }])
            expect(shown({ key: 'wfrp', data }, WFRP)).toEqual({
                key: 'wfrp',
                data: { ext: { wfrpmagic: open } },
            });
    });
});

it('a module hook sees the state of an old and of a new battle in one shape', () => {
    const seen: unknown[] = [];

    const participant = ruleSystemOf(HOMM).participant as RuleSystemParticipant;

    const before = Object.getOwnPropertyDescriptor(participant, 'redactSlot');

    // no module of homm redacts a slot of its own, so the test lends one
    participant.redactSlot = [
        (slot, scope, full) => {
            if (scope === 'battle') seen.push([slot, full]);

            return slot;
        },
    ];
    onTestFinished(() => {
        if (before) Object.defineProperty(participant, 'redactSlot', before);
        else delete participant.redactSlot;
    });

    for (const [, old, current] of SHAPES) {
        redactParticipantsForViewer(player, [foe(old), foe(current)], HOMM);

        const [a, b] = seen.splice(0);

        expect(a).toEqual(b);
        expect(a).toEqual([expect.anything(), current.system]);
    }
});
