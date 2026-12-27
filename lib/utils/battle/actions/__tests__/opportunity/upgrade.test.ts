/** Campaigns and battles stored while attacks of opportunity were a module */
import { describe, expect, it } from 'vitest';

import {
    type Base,
    rulesFor,
} from '../../../attack/__tests__/counter-blow/kit';
import { struck } from './cases';
import { at, CLUB, MapFight, seated } from './kit';

import '@/lib/server/systems/registry';
import '@/lib/test/install-systems';
import { restoreParticipantsAt } from '@/lib/utils/battle/store/history';
import { splitParticipant } from '@/lib/utils/battle/store/split-participant';
import type { LoadedBattle } from '@/lib/utils/battle/store/types';
import { upgradeReadyMechanics } from '@/lib/utils/battle/store/upgrade-ready-mechanics';
import { mergeRules, parseRules } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

const stored = (
    key: Base,
    { modules, on }: { modules?: string[]; on?: boolean } = {}
) => ({
    system: { key, ...(modules && { modules }) },
    actions: {
        enabled: true,
        ...(on !== undefined && { opportunityAttacks: on }),
    },
});

const given = (raw: unknown) =>
    parseRules(raw).customMechanics.list.find((m) => m.ready === 'opportunity');

describe.each(['dnd5e', 'homm'] as const)('a stored %s campaign', (key) => {
    it.each([
        ['without a module list', stored(key), true],
        ['with the module on', stored(key, { modules: ['opportunity'] }), true],
        [
            'with the switch off',
            stored(key, { modules: ['opportunity'], on: false }),
            false,
        ],
        ['switched off without a list', stored(key, { on: false }), false],
    ])('%s keeps the choice', (_, raw, enabled) => {
        expect(given(raw)).toMatchObject({ enabled });
        expect(parseRules(raw).actions).not.toHaveProperty(
            'opportunityAttacks'
        );
    });

    it('stays without it where the DM had removed the module', () => {
        const raw = stored(key, { modules: [], on: true });

        expect(given(raw)).toBeUndefined();
        expect(parseRules(raw).customMechanics.seeded).toContain('opportunity');
    });

    it('keeps the switched off choice through a save', () => {
        const raw = stored(key, { modules: ['opportunity'], on: false });

        const saved = mergeRules(parseRules(raw), {}, raw);

        expect(saved.ok && given(saved.stored)).toMatchObject({
            enabled: false,
        });
    });
});

const PINNED = parseRules(stored('dnd5e', { modules: ['opportunity'] }));

/** A duel as the module stored it: nobody carries a mechanic */
function oldBattle(spent: boolean): BattleParticipant[] {
    const plain = rulesFor('dnd5e');

    const before = { ...plain, customMechanics: { list: [] } };

    return [
        seated(before, { id: 'a', hero: true, hp: 200, at: at(2, 2) }),
        seated(before, {
            id: 'd',
            enemy: true,
            hp: 200,
            at: at(2, 3),
            attacks: [CLUB],
            reactionSpent: spent,
        }),
    ];
}

const upgraded = (ps: BattleParticipant[]) =>
    ps.map((p) => upgradeReadyMechanics(p, PINNED));

async function walkAway(participants: BattleParticipant[]) {
    const fight = new MapFight(PINNED, participants);

    await fight.move(at(6, 2), 'a');

    return struck(fight, 'd');
}

describe('a battle started with the module', () => {
    it.each([
        ['unspent', false, 1],
        ['spent', true, 0],
    ])('goes on with the reaction %s', async (_, spent, strikes) => {
        expect(await walkAway(upgraded(oldBattle(spent)))).toBe(strikes);
    });

    it('adds nothing on the next read', () => {
        const [once] = upgraded(oldBattle(false));

        expect(upgradeReadyMechanics(once, PINNED)).toBe(once);
    });

    it.each([
        ['unspent', false, 1],
        ['spent', true, 0],
    ])(
        'rolls back past the update to a reaction %s then',
        async (_, spent, strikes) => {
            const then = splitParticipant(oldBattle(spent)[1], {
                orderIndex: 1,
                isPending: false,
            });

            const [hero, foe] = upgraded(oldBattle(!spent));

            const { participants } = restoreParticipantsAt(
                [
                    {
                        seq: 1,
                        state: {
                            scene: {
                                round: 1,
                                turnIndex: 0,
                                status: 'active',
                            },
                            participants: [
                                { columns: then.columns, state: then.state },
                            ],
                        },
                    },
                ],
                {
                    scene: { id: 'b1' },
                    participants: [foe],
                    pending: [],
                } as unknown as LoadedBattle
            );

            expect(await walkAway(upgraded([hero, ...participants]))).toBe(
                strikes
            );
        }
    );
});
