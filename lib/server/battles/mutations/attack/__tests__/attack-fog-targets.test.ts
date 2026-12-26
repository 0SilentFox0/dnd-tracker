import { describe, expect, it } from 'vitest';

import { AttackType } from '@/lib/constants/battle';
import { attackBodySchema } from '@/lib/schemas/battle/battles';
import { createAttackMutation } from '@/lib/server/battles/mutations/attack/attack-mutation';
import {
    answer,
    at,
    casterOf,
    contextOf,
    D20,
    far,
    foe,
    FOG,
    hurt,
    MAP,
    near,
    type Over,
    UNLIT,
    VEIL,
    withEffect,
} from '@/lib/server/battles/mutations/spell/__tests__/fog-fixtures';
import { critPendingOf } from '@/lib/utils/battle/crit-choice/pending';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const bow: BattleAttack = {
    id: 'bow',
    name: 'Bow',
    type: AttackType.RANGED,
    range: '30 ft',
    attackBonus: 30,
    damageDice: '1d6',
    damageType: 'piercing',
};

const armed = (
    p: BattleParticipant,
    over: Partial<BattleAttack> = {},
    rest: Partial<BattleParticipant['battleData']> = {}
): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        attacks: [
            { ...bow, ...over },
            { ...bow, id: 'off', type: AttackType.MELEE, hand: 'off' },
        ],
        ...rest,
    },
});

const OPEN: Over = { fog: { ...FOG, mode: 'off' } };

const attack = createAttackMutation({
    loadPool: async () => ({ units: [], races: [] }),
    loadSpells: async () => [],
});

const body = (over: Record<string, unknown>) =>
    attackBodySchema.parse({
        attackerId: 'hero',
        attackId: 'bow',
        d20Roll: 15,
        damageRolls: [4],
        ...over,
    });

const pair = (over: Record<string, unknown>) =>
    ['far', 'ghost'].map((id) =>
        Object.fromEntries(
            Object.entries(over).map(([key, value]) => [
                key,
                Array.isArray(value)
                    ? value.map((v) => (v === 'HIDDEN' ? id : v))
                    : value === 'HIDDEN'
                      ? id
                      : value,
            ])
        )
    );

describe.each([
    ['d20', D20],
    ['wfrp', WFRP_RULES],
])('%s: a weapon attack aimed by id at an enemy in the fog', (_name, rules) => {
    const hero = armed(at(casterOf(rules), 1));

    const strike = (
        over: Record<string, unknown>,
        participants = [hero, near, far],
        ctx: Over = {}
    ) => attack(contextOf(rules, participants, ctx), body(over));

    it.each([
        ['one target', { targetId: 'HIDDEN' }],
        ['a list of one', { targetIds: ['HIDDEN'] }],
        ['the server rolls', { targetId: 'HIDDEN', serverRoll: true }],
        ['the off hand', { targetId: 'HIDDEN', secondary: true }],
        [
            'a roll per target',
            {
                targetIds: ['near', 'HIDDEN'],
                d20Roll: undefined,
                attackRolls: [15, 15],
            },
        ],
        ['a roll out of the dice', { targetId: 'HIDDEN', d20Roll: 100 }],
    ])('%s: the answer for an unknown target', async (_n, over) => {
        const [hidden, unknown] = await Promise.all(
            pair(over).map((sent) => answer(strike(sent)))
        );

        expect(hidden).not.toBe('accepted');
        expect(hidden).toEqual(unknown);
    });

    it.each(UNLIT)('the same in %s', async (_n, over) => {
        for (const sent of [
            { targetId: 'HIDDEN' },
            { targetId: 'HIDDEN', serverRoll: true },
            { targetIds: ['HIDDEN'] },
        ]) {
            const [hidden, unknown] = await Promise.all(
                pair(sent).map((b) =>
                    answer(strike(b, [hero, near, far], over))
                )
            );

            expect(hidden).not.toBe('accepted');
            expect(hidden).toEqual(unknown);
        }
    });

    describe('an invisible enemy', () => {
        const veiled = withEffect(far, VEIL);

        const sent = (
            targetId: string,
            attacker: BattleParticipant,
            over = OPEN
        ) => answer(strike({ targetId }, [attacker, near, veiled], over));

        it('in reach is a target', async () => {
            expect(await sent('far', armed(hero, { range: '600 ft' }))).toBe(
                'accepted'
            );
        });

        it.each<[string, Over]>([['the fog', {}], ...UNLIT])(
            'in %s as well: struck blindly, not told apart',
            async (_n, over) => {
                expect(
                    await sent('far', armed(hero, { range: '600 ft' }), over)
                ).toBe('accepted');
            }
        );

        it.each<[string, BattleParticipant, Over]>([
            ['too far', hero, OPEN],
            [
                'a weapon that cannot reach',
                armed(hero, { type: AttackType.MELEE }),
                OPEN,
            ],
            [
                'behind a wall',
                armed(hero, { range: '600 ft' }),
                {
                    ...OPEN,
                    map: {
                        ...MAP,
                        walls: Array.from(
                            { length: MAP.rows },
                            (_v, y) => `10:${y}:e`
                        ),
                    },
                },
            ],
            [
                'the action is used',
                {
                    ...armed(hero, { range: '600 ft' }),
                    actionFlags: { ...hero.actionFlags, hasUsedAction: true },
                },
                OPEN,
            ],
        ])(
            '%s: the answer for an unknown target',
            async (_n, attacker, over) => {
                const hidden = await sent('far', attacker, over);

                expect(hidden).not.toBe('accepted');
                expect(hidden).toEqual(await sent('ghost', attacker, over));
            }
        );
    });

    it.each([
        [
            'no ammunition',
            armed(
                hero,
                { ammo: { capacity: 1, reload: 1 } },
                { ammo: { bow: 0 } }
            ),
        ],
        [
            'the action is used',
            {
                ...hero,
                actionFlags: { ...hero.actionFlags, hasUsedAction: true },
            },
        ],
        ['a weapon that cannot reach', armed(hero, { type: AttackType.MELEE })],
    ])('%s: still the same answer', async (_n, attacker) => {
        const [hidden, unknown] = await Promise.all(
            pair({ targetId: 'HIDDEN' }).map((sent) =>
                answer(strike(sent, [attacker, near, far]))
            )
        );

        expect(hidden).not.toBe('accepted');
        expect(hidden).toEqual(unknown);
    });

    it.each([
        ['listed first', ['HIDDEN', 'near']],
        ['listed last', ['near', 'HIDDEN']],
    ])(
        'one hidden among several, %s: only the visible one is attacked',
        async (_n, targetIds) => {
            const [hidden, unknown] = await Promise.all(
                pair({ targetIds }).map((sent) => strike(sent))
            );

            expect(hurt(hidden)).not.toContain('far');
            expect(hidden.participants).toEqual(unknown.participants);
        }
    );

    it.each<[string, Over]>([
        ['the DM', { isDM: true, userId: 'dm' }],
        ['a battle without a map', { map: null }],
        ['the fog switched off', { fog: { ...FOG, mode: 'off' } }],
    ])('%s: not refused by the fog', async (_n, over) => {
        const long = armed(hero, { range: '600 ft' });

        expect(
            await answer(strike({ targetId: 'far' }, [long, near, far], over))
        ).toBe('accepted');
    });
});

describe('an attack paused for the DM to choose a crit', () => {
    const hero = armed(at(casterOf(D20), 1));

    const party = [hero, near, far];

    const paused = async () => {
        const base = contextOf(DEFAULT_RULES, party);

        const ctx = { ...base, meta: { ...base.meta, critChoiceByDm: true } };

        const out = await attack(
            ctx,
            body({ targetIds: ['near', 'far'], d20Roll: 20 })
        );

        const pending = critPendingOf(out.scene?.pendingChoice);

        if (!pending) throw new Error('the attack did not pause');

        return { ctx, hidden: pending.hidden };
    };

    it('does not let the hidden target in on resume', async () => {
        const {
            ctx,
            hidden: { seed, request },
        } = await paused();

        const out = await attack(ctx, request as never, { seed, choices: {} });

        expect(hurt(out)).toEqual(['near']);
    });

    it('a stored attack keeps a target that went into the fog', async () => {
        const out = await attack(
            contextOf(D20, [armed(hero, { range: '600 ft' }), near, far]),
            body({ targetId: 'far' }),
            { seed: 1, choices: {} }
        );

        expect(hurt(out)).toEqual(['far']);
    });
});

it('a swallowed hero attacks its host, whatever the fog says', async () => {
    const hero = armed(at(casterOf(D20), 1), { range: '600 ft' });

    const inside: BattleParticipant = {
        ...hero,
        battleData: {
            ...hero.battleData,
            activeEffects: [
                {
                    id: 'swallowed',
                    name: 'Swallowed',
                    type: 'debuff',
                    duration: 3,
                    effects: [],
                    appliedAt: { round: 1, timestamp: new Date(0) },
                    offMap: { mode: 'engulfed', hostId: 'far' },
                } as never,
            ],
        },
    };

    expect(
        await answer(
            attack(
                contextOf(D20, [inside, near, far, foe('spare')]),
                body({ targetId: 'far' })
            )
        )
    ).toBe('accepted');
});
