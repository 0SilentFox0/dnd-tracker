import type { Spell } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import {
    answer,
    at,
    cast,
    casterOf,
    contextOf,
    D20,
    far,
    hurt,
    mutation,
    near,
    type Over,
    request,
    row,
    UNKNOWN,
    withEffect,
} from './fog-fixtures';

import { serverCounterWindowMutation } from '@/lib/server/battles/mutations/counter-window/counter-window-default';
import { serverSpellMutation } from '@/lib/server/battles/mutations/spell/spell-default';
import { battleErrorResponse } from '@/lib/server/battles/run-mutation';
import { counterPendingOf } from '@/lib/utils/battle/counter/pending';
import type { BattleParticipant } from '@/types/battle';

describe('a refused target gives nothing away', () => {
    const hero = at(casterOf(D20), 1);

    const party = [hero, near, far];

    const both = async (
        participants: BattleParticipant[],
        spell = row(),
        body: Record<string, unknown> = {}
    ) =>
        Promise.all(
            ['far', 'ghost'].map((id) =>
                answer(
                    cast(D20, spell, participants, { targetIds: [id], ...body })
                )
            )
        );

    it.each([
        [
            'the caster may not harm anybody',
            [
                withEffect(hero, {
                    effects: [{ type: 'no_hostile_spells', value: 1 }],
                } as never),
                near,
                far,
            ],
            row({ targeting: { kind: 'ally' } }),
        ],
        ['the wrong side', party, row({ targeting: { kind: 'ally' } })],
        [
            'an enemy in the air',
            [
                hero,
                near,
                {
                    ...far,
                    battleData: {
                        ...far.battleData,
                        airborne: { since: 1, percent: 100, name: 'Dive' },
                    },
                },
            ],
            row(),
        ],
    ])('%s', async (_n, participants, spell) => {
        const [hidden, unknown] = await both(participants, spell);

        expect(hidden).toEqual(unknown);
    });
});

describe('a round that only prepares a long cast', () => {
    const long = row({
        level: 1,
        cost: 'long',
        casting: { rounds: 3, text: '3 rounds' },
    });

    const ritualist: BattleParticipant = {
        ...at(casterOf(D20), 1),
        spellcasting: {
            spellSlots: { '1': { max: 1, current: 1 } },
            knownSpells: ['s1'],
        },
    };

    const party = [ritualist, near, far];

    const prepare = (participants: BattleParticipant[], over: Over = {}) => {
        const scene = { ...contextOf(D20, participants).scene, ...over.scene };

        return (...targetIds: string[]) =>
            cast(
                D20,
                long,
                participants,
                { targetIds, slotKey: '1' },
                { ...over, scene }
            );
    };

    const roundsLeft = (out: { participants: BattleParticipant[] }) =>
        out.participants[0].battleData.pendingCast?.remainingRounds;

    it('the first round refuses a hidden target like an unknown one', async () => {
        const first = prepare(party);

        expect(await answer(first('far'))).toEqual(UNKNOWN);
        expect(await answer(first('near', 'far'))).toEqual(UNKNOWN);
        expect(await answer(first('ghost'))).toEqual(UNKNOWN);
    });

    it('so does the next round', async () => {
        const begun = await prepare(party)();

        const participants = begun.participants.map((p) => ({
            ...p,
            actionFlags: { ...p.actionFlags, hasUsedAction: false },
        }));

        const next = prepare(participants, {
            scene: { ...contextOf(D20, party).scene, round: 2 },
        });

        expect(await answer(next('far'))).toEqual(UNKNOWN);
        expect(await answer(next('ghost'))).toEqual(UNKNOWN);
        expect(roundsLeft(await next())).toBe(1);
    });

    it('goes on without a target, with one in sight and for the DM', async () => {
        expect(roundsLeft(await prepare(party)())).toBe(2);
        expect(roundsLeft(await prepare(party)('near'))).toBe(2);
        expect(roundsLeft(await prepare(party, { isDM: true })('far'))).toBe(2);
    });
});

describe('other sources of a spell', () => {
    const hero = at(casterOf(D20), 1);

    it('a spell of an item is refused like any other', async () => {
        const wand: BattleParticipant = {
            ...hero,
            spellcasting: {
                spellSlots: {},
                knownSpells: [],
                grants: [
                    {
                        key: 'wand',
                        spellId: 's1',
                        label: 'Wand',
                        pool: 'wand',
                        cost: 1,
                    },
                ],
            },
            battleData: {
                ...hero.battleData,
                pools: { wand: { label: 'Wand', max: 3, rest: 'long' } },
            },
        };

        const use = (id: string) =>
            cast(D20, row(), [wand, near, far], {
                targetIds: [id],
                grantKey: 'wand',
            });

        expect(await answer(use('far'))).toEqual(UNKNOWN);
        expect(hurt(await use('near'))).toEqual(['near']);
    });

    it('a counter answers a caster in the fog: the server named the target', async () => {
        const counter = row({
            id: 'cs',
            name: 'Counterspell',
            level: 3,
            cost: 'reaction',
            resolution: {
                kind: 'save',
                ability: 'constitution',
                onSuccess: 'none',
            },
            spellEffects: [{ kind: 'interruptCast' }],
        });

        const rows: Record<string, Spell> = {
            s1: row({ level: 1 }),
            cs: counter,
        };

        const deps = {
            loadSpell: async (id: string) => rows[id] ?? null,
            loadPool: async () => ({ units: [], races: [] }),
            loadInterruptSpells: async () => [
                { id: 'cs', name: 'Counterspell', level: 3, range: 600 },
            ],
        };

        const mage: BattleParticipant = {
            ...far,
            spellcasting: {
                spellSlots: { '1': { max: 1, current: 1 } },
                knownSpells: ['s1'],
            },
        };

        const guard: BattleParticipant = {
            ...hero,
            spellcasting: {
                spellSlots: { '3': { max: 1, current: 1 } },
                knownSpells: ['cs'],
                spellcastingAbility: 'intelligence',
            },
        };

        const opened = await serverSpellMutation(deps)(
            contextOf(D20, [mage, guard], { isDM: true, userId: 'dm' }),
            {
                casterId: 'far',
                spellId: 's1',
                targetIds: ['hero'],
                diceRolls: [4],
            } as never
        );

        const pendingChoice = opened.scene?.pendingChoice ?? null;

        const ctx = contextOf(D20, opened.participants);

        const out = await serverCounterWindowMutation({
            spell: (options) => serverSpellMutation(deps, options),
        })({ ...ctx, scene: { ...ctx.scene, pendingChoice } }, {
            action: 'cast',
            windowId: counterPendingOf(pendingChoice)?.shown.windowId,
            reactorId: 'hero',
        } as never);

        expect(
            out.participants.find((p) => p.basicInfo.id === 'hero')
                ?.spellcasting.spellSlots['3'].current
        ).toBe(0);
    });

    it('a cast repeated after a pause keeps its target', async () => {
        const out = await mutation(row())(
            contextOf(D20, [hero, near, far]),
            request(D20, { targetIds: ['far'] }),
            undefined,
            { seed: 1 }
        );

        expect(hurt(out)).toEqual(['far']);
    });

    it('a swallowed hero reaches its host, whatever the fog says', async () => {
        const inside = withEffect(hero, {
            offMap: { mode: 'engulfed', hostId: 'far' },
        } as never);

        expect(
            await answer(
                cast(D20, row(), [inside, near, far], { targetIds: ['far'] })
            )
        ).toBe('accepted');
    });

    it('a creature off the map keeps its own answer', async () => {
        const banished = withEffect(far, {
            offMap: { mode: 'banish' },
        } as never);

        expect(
            await answer(
                cast(D20, row(), [hero, near, banished], { targetIds: ['far'] })
            )
        ).toMatchObject({
            message: expect.not.stringMatching(/targetMissing/),
        });
    });

    it('answers 422', async () => {
        const err = await cast(D20, row(), [hero, near, far], {
            targetIds: ['far'],
        }).catch((e: unknown) => e);

        expect(battleErrorResponse(err).status).toBe(422);
    });
});
