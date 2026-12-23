import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { getHeroDamageDiceForLevel } from '@/lib/constants/hero-scaling';
import { attackBodySchema } from '@/lib/schemas/battles';
import { attackMutation } from '@/lib/server/battles/mutations/attack/attack-mutation';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { attackDamageParts } from '@/lib/utils/battle/damage/attack-parts';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleAccessError, BattleRuleError } from '@/lib/utils/battle/store';
import { REJECT } from '@/lib/utils/battle/store/reject';
import {
    diceSlots,
    mergeDiceFormulas,
    parseDice,
} from '@/lib/utils/common/dice';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import { pendingSlot } from '@/systems/morale/__tests__/pending';

const DND5E = parseRules({
    system: { key: 'dnd5e' },
    criticals: { doubleDice: true, effects: false },
});

const base = createMockParticipant();

const hero = createMockParticipant({
    basicInfo: { ...base.basicInfo, id: 'hero', controlledBy: 'user-1' },
    battleData: {
        ...base.battleData,
        attacks: [
            {
                id: 'sword',
                name: 'Меч',
                type: AttackType.MELEE,
                attackBonus: 5,
                damageDice: '1d8',
                damageType: 'slashing',
            },
        ],
    },
});

// lots of HP and a non-crit roll: the crit effect is random and may kill the target, then the turn jumps
const goblin = createMockParticipant({
    basicInfo: {
        ...base.basicInfo,
        id: 'gob',
        side: ParticipantSide.ENEMY,
        controlledBy: 'dm',
    },
    combatStats: { ...base.combatStats, maxHp: 100, currentHp: 100 },
});

const ctx = {
    scene: {
        id: 'b1',
        campaignId: 'c1',
        status: 'active',
        round: 1,
        turnIndex: 0,
        version: 2,
        eventSeq: 3,
        pendingChoice: null,
        startedAt: null,
        completedAt: null,
    },
    participants: [hero, goblin],
    pending: [],
    meta: { map: null, rules: DEFAULT_RULES },
    userId: 'user-1',
    isDM: false,
} as unknown as BattleMutationContext;

const errorCode = (run: Promise<unknown>) =>
    run.then(
        () => undefined,
        (e: { code?: string }) => e.code
    );

const body = (over: Record<string, unknown> = {}) =>
    attackBodySchema.parse({
        attackerId: 'hero',
        targetId: 'gob',
        attackId: 'sword',
        d20Roll: 15,
        damageRolls: [8],
        ...over,
    });

describe('attack mutation', () => {
    it('атака без endTurn — подія атаки, хід не змінюється', async () => {
        const out = await attackMutation(ctx, body());

        expect(out.events[0].type).toBe('attack');
        expect(out.scene?.turnIndex).toBeUndefined();
    });

    it('схема: поле obstacle від клієнта ігнорується — перешкоду рахує сервер', () => {
        expect(body({ obstacle: true })).not.toHaveProperty('obstacle');
    });

    it('ручна перевага без навичок — сервер бере більший із двох d20', async () => {
        expect(
            attackBodySchema.safeParse({
                attackerId: 'hero',
                targetId: 'gob',
                d20Roll: 15,
                rollMode: 'краще',
            }).success
        ).toBe(false);

        const out = await attackMutation(
            ctx,
            body({ d20Roll: 2, advantageRoll: 16, rollMode: 'advantage' })
        );

        expect(out.events[0].details).toMatchObject({
            actionDetails: {
                chosenD20: 16,
                secondRoll: { mode: 'advantage', manual: true },
            },
        });
    });

    it('перевага: diceRolls містить обидва d20 і групу шкоди з розмірами кубиків', async () => {
        const out = await attackMutation(
            ctx,
            body({
                d20Roll: 2,
                advantageRoll: 16,
                rollMode: 'advantage',
                damageRolls: [3],
            })
        );

        const [firstSlot] = diceSlots(
            attackDamageParts(hero, hero.battleData.attacks[0], DEFAULT_RULES)
                .formula
        );

        expect(out.events[0].details).toMatchObject({
            actionDetails: {
                diceRolls: [
                    {
                        kind: 'attack',
                        rollerId: 'hero',
                        targetId: 'gob',
                        dice: [
                            { sides: 20, value: 2 },
                            { sides: 20, value: 16, chosen: true },
                        ],
                    },
                    {
                        kind: 'damage',
                        rollerId: 'hero',
                        targetId: 'gob',
                        dice: [{ sides: firstSlot, value: 3 }],
                    },
                ],
            },
        });
    });

    it('атака з endTurn — хід передається тим самим збереженням', async () => {
        const out = await attackMutation(ctx, body({ endTurn: true }));

        expect(out.scene).toMatchObject({
            turnIndex: 1,
        });
    });

    it('чужий атакувальник — 403', async () => {
        await expect(
            attackMutation({ ...ctx, userId: 'someone' } as never, body())
        ).rejects.toThrow(BattleAccessError);
    });

    it('невідома ціль — 422 action_rejected або 404', async () => {
        await expect(
            attackMutation(ctx, body({ targetId: 'nobody' }))
        ).rejects.toThrow(Error);
    });

    it('помилки фази атаки — це помилки пайплайну', async () => {
        const err = await attackMutation(ctx, body({ attackerId: 'gob' })).then(
            () => null,
            (e: unknown) => e
        );

        if (err)
            expect(
                err instanceof BattleAccessError ||
                    err instanceof BattleRuleError
            ).toBe(true);
    });

    it('неможливий кидок шкоди (99 на d8) — invalid_dice', async () => {
        await expect(
            attackMutation(ctx, body({ damageRolls: [99] }))
        ).rejects.toThrow(expect.objectContaining({ code: 'invalid_dice' }));
    });

    describe('damage dice count', () => {
        const withWeapon = (damageDice: string) => ({
            ...ctx,
            meta: { ...ctx.meta, rules: DND5E },
            participants: [
                {
                    ...hero,
                    battleData: {
                        ...hero.battleData,
                        attacks: [{ ...hero.battleData.attacks[0], damageDice }],
                    },
                },
                goblin,
            ],
        });

        const lost = async (damageRolls: number[], d20Roll = 15) => {
            const out = await attackMutation(
                withWeapon('1d8'),
                body({ damageRolls, d20Roll })
            );

            const gob = out.participants.find((p) => p.basicInfo.id === 'gob');

            return 100 - (gob?.combatStats.currentHp ?? 0);
        };

        it('doubled dice on a normal hit do not raise the damage', async () => {
            expect(await lost([5, 8])).toBe(await lost([5]));
        });

        it('a real crit still counts both dice of the client', async () => {
            expect((await lost([5, 8], 20)) - (await lost([5]))).toBe(8);
        });

        it('an oversized die in a small slot of a mixed formula is refused', async () => {
            const strike = (damageRolls: number[]) =>
                errorCode(
                    attackMutation(withWeapon('1d4+1d12'), body({ damageRolls }))
                );

            expect(await strike([4, 12])).toBeUndefined();
            expect(await strike([12, 12])).toBe('invalid_dice');
        });
    });

    it('герой кидає кубики зброї плюс кубики рівня — це не помилка', async () => {
        const heroAttacker = {
            ...hero,
            basicInfo: { ...hero.basicInfo, sourceType: 'character' as const },
            abilities: { ...hero.abilities, level: 9 },
            battleData: {
                ...hero.battleData,
                attacks: [
                    {
                        id: 'sword',
                        name: 'Меч',
                        type: AttackType.MELEE,
                        attackBonus: 5,
                        damageDice: '1d6',
                        damageType: 'slashing',
                    },
                ],
            },
        };

        const formula = mergeDiceFormulas(
            '1d6',
            getHeroDamageDiceForLevel(9, AttackType.MELEE)
        );

        const rolls = (parseDice(formula)?.groups ?? []).flatMap((g) =>
            Array.from({ length: g.count }, () => g.size)
        );

        expect(
            await errorCode(
                attackMutation(
                    { ...ctx, participants: [heroAttacker, goblin] } as never,
                    body({ damageRolls: rolls })
                )
            )
        ).not.toBe('invalid_dice');
    });

    it('нестандартний запис кубиків зброї ("1d8 piercing") не блокує атаку', async () => {
        const odd = {
            ...hero,
            basicInfo: { ...hero.basicInfo, sourceType: 'unit' as const },
            battleData: {
                ...hero.battleData,
                attacks: [
                    {
                        id: 'sword',
                        name: 'Меч',
                        type: AttackType.MELEE,
                        attackBonus: 5,
                        damageDice: '1d8 piercing',
                        damageType: 'piercing',
                    },
                ],
            },
        };

        expect(
            await errorCode(
                attackMutation(
                    { ...ctx, participants: [odd, goblin] } as never,
                    body({ damageRolls: [5] })
                )
            )
        ).not.toBe('invalid_dice');
    });

    it('атакувальник у паніці (pendingMoraleCheck із пропуском) — action_used', async () => {
        const panic = {
            participantId: 'hero',
            d10Roll: 1,
            moraleResult: {
                shouldSkipTurn: true,
                hasExtraTurn: false,
                moralePositive: false,
                message: '',
            },
        };

        await expect(
            attackMutation(
                {
                    ...ctx,
                    scene: { ...ctx.scene, sceneState: pendingSlot(panic) },
                } as BattleMutationContext,
                body()
            )
        ).rejects.toThrow(expect.objectContaining({ code: 'action_used' }));
    });

    describe('карта', () => {
        const map = { cols: 10, rows: 5, background: null, opacity: 0.3 };

        const placed = [
            {
                ...hero,
                battleData: { ...hero.battleData, position: { x: 0, y: 0 } },
            },
            {
                ...goblin,
                battleData: { ...goblin.battleData, position: { x: 5, y: 0 } },
            },
        ];

        it('на карті ближня атака по далекій цілі відхиляється', async () => {
            const onMap = {
                ...ctx,
                participants: placed,
                meta: { map, rules: DEFAULT_RULES },
            } as unknown as BattleMutationContext;

            expect(await errorCode(attackMutation(onMap, body()))).toBe(
                'action_rejected'
            );
        });

        it('атакер із attackHitsAllEnemies теж підпадає під правило досяжності', async () => {
            const sweeper = {
                ...placed[0],
                battleData: {
                    ...placed[0].battleData,
                    resolvedAbilities: [
                        resolved({
                            trigger: { event: 'passive' },
                            effects: [
                                { kind: 'flag', flag: 'attackHitsAllEnemies' },
                            ],
                        }),
                    ],
                },
            };

            const onMap = {
                ...ctx,
                participants: [sweeper, placed[1]],
                meta: { map, rules: DEFAULT_RULES },
            } as unknown as BattleMutationContext;

            expect(await errorCode(attackMutation(onMap, body()))).toBe(
                'action_rejected'
            );
        });

        it('attackHitsAllEnemies на карті без ворогів у досяжності — action_rejected, а не 404', async () => {
            const sweeper = {
                ...placed[0],
                battleData: {
                    ...placed[0].battleData,
                    resolvedAbilities: [
                        resolved({
                            trigger: { event: 'passive' },
                            effects: [
                                { kind: 'flag', flag: 'attackHitsAllEnemies' },
                            ],
                        }),
                    ],
                },
            };

            const fallen = {
                ...placed[1],
                combatStats: {
                    ...placed[1].combatStats,
                    currentHp: 0,
                    status: 'unconscious' as const,
                },
                battleData: {
                    ...placed[1].battleData,
                    position: { x: 1, y: 0 },
                },
            };

            const far = {
                ...goblin,
                basicInfo: { ...goblin.basicInfo, id: 'gob-far' },
                battleData: { ...goblin.battleData, position: { x: 9, y: 4 } },
            };

            const onMap = {
                ...ctx,
                participants: [sweeper, fallen, far],
                meta: { map, rules: DEFAULT_RULES },
            } as unknown as BattleMutationContext;

            await expect(attackMutation(onMap, body())).rejects.toMatchObject({
                code: 'action_rejected',
                message: REJECT.noEnemyInReach,
            });
        });

        it('без карти та сама атака проходить як раніше', async () => {
            const noMap = {
                ...ctx,
                participants: placed,
                meta: { map: null, rules: DEFAULT_RULES },
            } as unknown as BattleMutationContext;

            expect(
                await errorCode(attackMutation(noMap, body()))
            ).toBeUndefined();
        });
    });
});
