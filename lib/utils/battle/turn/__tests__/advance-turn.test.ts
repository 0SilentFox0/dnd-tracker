import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { ParticipantSide } from '@/lib/constants/battle';
import { makeEffect, resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { mapAction } from '@/lib/utils/battle/fx/map-action';
import { eventTextOf } from '@/lib/utils/battle/log/__tests__/event-text';
import type { BattleSceneState } from '@/lib/utils/battle/store';
import { advanceTurn } from '@/lib/utils/battle/turn';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { pendingMoraleOf, pendingSlot } from '@/systems/morale/__tests__/pending';
import type { BattleAction } from '@/types/battle-actions';
import type { BattleMapConfig } from '@/types/battle-grid';

const scene: BattleSceneState = {
    id: 'b1',
    campaignId: 'c1',
    status: 'active',
    round: 1,
    turnIndex: 0,
    version: 1,
    eventSeq: 0,
    pendingChoice: null,
    startedAt: null,
    completedAt: null,
};

const base = createMockParticipant();

const hero = createMockParticipant({
    basicInfo: { ...base.basicInfo, id: 'hero' },
});

const goblin = createMockParticipant({
    basicInfo: {
        ...base.basicInfo,
        id: 'gob',
        side: ParticipantSide.ENEMY,
        controlledBy: 'dm',
    },
});

describe('advanceTurn', () => {
    it('передає хід наступному живому учаснику', () => {
        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, goblin],
            pending: [],
            scene,
        });

        expect(out.scene).toMatchObject({
            turnIndex: 1,
            round: 1,
        });
    });

    it('після останнього — новий раунд', () => {
        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, goblin],
            pending: [],
            scene: { ...scene, turnIndex: 1 },
        });

        expect(out.scene.round).toBe(2);
    });

    it('новий раунд прибирає барʼєри, що діяли до кінця минулого раунду', () => {
        const map: BattleMapConfig = {
            cols: 10,
            rows: 10,
            background: null,
            opacity: 0.3,
            terrain: {
                '1:1': { kind: 'barrier', untilRound: 1 },
                '2:2': { kind: 'barrier', untilRound: 2 },
            },
        };

        const sameRound = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, goblin],
            pending: [],
            scene,
            map,
        });

        expect(sameRound.scene.map).toBeUndefined();

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, goblin],
            pending: [],
            scene: { ...scene, turnIndex: 1 },
            map,
        });

        expect(out.scene.round).toBe(2);
        expect(out.scene.map?.terrain).toEqual({
            '2:2': { kind: 'barrier', untilRound: 2 },
        });

        const nothing = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, goblin],
            pending: [],
            scene: { ...scene, turnIndex: 1 },
            map: null,
        });

        expect(nothing.scene.map).toBeUndefined();
    });

    it('саммони з pending входять у бій у новому раунді', () => {
        const wolf = createMockParticipant({
            basicInfo: { ...base.basicInfo, id: 'wolf' },
        });

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, goblin],
            pending: [wolf],
            scene: { ...scene, turnIndex: 1 },
        });

        expect(out.participants.map((p) => p.basicInfo.id)).toContain('wolf');
        expect(out.pending).toEqual([]);
    });

    it('усі вороги впали — бій завершено', () => {
        const dead = {
            ...goblin,
            combatStats: {
                ...goblin.combatStats,
                currentHp: 0,
                status: 'dead' as const,
            },
        };

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, dead],
            pending: [],
            scene,
        });

        expect(out.scene.status).toBe('completed');
    });

    it('усі вороги впали, але план тримає — бій не завершується', () => {
        const dead = {
            ...goblin,
            combatStats: {
                ...goblin.combatStats,
                currentHp: 0,
                status: 'dead' as const,
            },
        };

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, dead],
            pending: [],
            scene,
            hold: true,
        });

        expect(out.scene.status).not.toBe('completed');
    });

    it('невикористаний відкладений кидок моралі застосовується і скидається', () => {
        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, goblin],
            pending: [],
            scene: {
                ...scene,
                sceneState: pendingSlot({
                    participantId: 'hero',
                    d10Roll: 1,
                    moraleResult: {
                        shouldSkipTurn: true,
                        hasExtraTurn: false,
                        message: 'Пропуск',
                        moralePositive: false,
                    },
                }),
            },
        });

        expect(pendingMoraleOf(out.scene.sceneState ?? undefined)).toBeNull();
        expect(out.actions.some((a) => eventTextOf(a).length > 0)).toBe(true);
    });

    it('новий раунд вставляє саммона за ініціативою (саммон не пропускає хід)', () => {
        const deadFirst = {
            ...hero,
            abilities: {
                ...hero.abilities,
                initiative: 20,
                baseInitiative: 20,
            },
            combatStats: {
                ...hero.combatStats,
                currentHp: 0,
                status: 'unconscious' as const,
            },
        };

        const mid = createMockParticipant({
            basicInfo: { ...base.basicInfo, id: 'mid' },
            abilities: {
                ...base.abilities,
                initiative: 10,
                baseInitiative: 10,
            },
        });

        const enemy = {
            ...goblin,
            abilities: {
                ...goblin.abilities,
                initiative: 5,
                baseInitiative: 5,
            },
        };

        const wolf = createMockParticipant({
            basicInfo: { ...base.basicInfo, id: 'wolf' },
            abilities: {
                ...base.abilities,
                initiative: 30,
                baseInitiative: 30,
            },
        });

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [deadFirst, mid, enemy],
            pending: [wolf],
            scene: { ...scene, turnIndex: 2 },
        });

        expect(out.scene.round).toBe(2);
        expect(out.participants[out.scene.turnIndex ?? -1].basicInfo.id).toBe(
            'wolf'
        );
        expect(out.participants.map((p) => p.basicInfo.id)).toEqual([
            'wolf',
            'hero',
            'mid',
            'gob',
        ]);
    });

    describe('додатковий хід від моралі', () => {
        const moraleExtra = {
            participantId: 'hero',
            d10Roll: 10,
            moraleResult: {
                shouldSkipTurn: false,
                hasExtraTurn: true,
                message: 'Додатковий хід',
                moralePositive: true,
            },
        };

        const poisoned = (p: typeof hero) => ({
            ...p,
            battleData: {
                ...p.battleData,
                activeEffects: [
                    makeEffect('e1', {
                        name: 'Отрута',
                        type: 'debuff',
                        dotDamage: { damagePerRound: 1, damageType: 'poison' },
                    }),
                ],
            },
        });

        it('мораль не створює клона, а позначає учасника', () => {
            const out = advanceTurn({
                rules: DEFAULT_RULES,
                participants: [hero, goblin],
                pending: [],
                scene: {
                    ...scene,
                    turnIndex: 0,
                    sceneState: pendingSlot(moraleExtra),
                },
            });

            expect(out.participants).toHaveLength(2);
            expect(out.participants[0].actionFlags.hasExtraTurn).toBe(true);
            expect(out.scene).toMatchObject({ turnIndex: 1, round: 1 });
        });

        it('наприкінці раунду учасник із додатковим ходом ходить ще раз у тому ж раунді, без повторного DoT і тривалостей', () => {
            const marked = poisoned({
                ...hero,
                actionFlags: {
                    ...hero.actionFlags,
                    hasUsedAction: true,
                    hasExtraTurn: true,
                },
            });

            const out = advanceTurn({
                rules: DEFAULT_RULES,
                participants: [marked, goblin],
                pending: [],
                scene: { ...scene, turnIndex: 1 },
            });

            const extra = out.participants[0];

            expect(out.scene).toMatchObject({ turnIndex: 0, round: 1 });
            expect(extra.actionFlags).toMatchObject({
                hasUsedAction: false,
                hasExtraTurn: false,
            });
            expect(extra.combatStats.currentHp).toBe(
                hero.combatStats.currentHp
            );
            expect(extra.battleData.activeEffects[0].duration).toBe(2);
        });

        it('додатковий хід скидає витрачений рух', () => {
            const marked = {
                ...hero,
                actionFlags: { ...hero.actionFlags, hasExtraTurn: true },
                battleData: { ...hero.battleData, movementUsed: 6 },
            };

            const out = advanceTurn({
                rules: DEFAULT_RULES,
                participants: [marked, goblin],
                pending: [],
                scene: { ...scene, turnIndex: 1 },
            });

            expect(out.participants[0].battleData.movementUsed).toBe(0);
        });

        it('у повітрі додаткового ходу немає, приземлення лише в черговому ході наступного раунду', () => {
            const map: BattleMapConfig = testMap();

            const marked = {
                ...hero,
                actionFlags: { ...hero.actionFlags, hasExtraTurn: true },
                battleData: {
                    ...hero.battleData,
                    airborne: {
                        landAt: { x: 4, y: 4 },
                        since: 1,
                        percent: 200,
                        name: 'Пікірування',
                    },
                },
            };

            const out = advanceTurn({
                rules: DEFAULT_RULES,
                participants: [marked, goblin],
                pending: [],
                scene: { ...scene, turnIndex: 1 },
                map,
            });

            expect(out.scene).toMatchObject({ turnIndex: 0, round: 2 });
            expect(out.participants[0].actionFlags.hasExtraTurn).toBe(false);
            expect(out.participants[0].battleData.extraTurnActive).toBeFalsy();
            expect(out.participants[0].battleData.airborne).toBeUndefined();
            expect(out.participants[0].battleData.position).toEqual({
                x: 4,
                y: 4,
            });
        });

        it('у раунд піке мораль не дає ходу і грифон лишається в повітрі', () => {
            const map: BattleMapConfig = testMap();

            const marked = {
                ...hero,
                actionFlags: { ...hero.actionFlags, hasExtraTurn: true },
                battleData: {
                    ...hero.battleData,
                    airborne: {
                        landAt: { x: 4, y: 4 },
                        since: 2,
                        percent: 200,
                        name: 'Пікірування',
                    },
                },
            };

            const out = advanceTurn({
                rules: DEFAULT_RULES,
                participants: [marked, goblin],
                pending: [],
                scene: { ...scene, round: 2, turnIndex: 0 },
                map,
            });

            expect(out.scene).toMatchObject({ turnIndex: 1, round: 2 });
            expect(out.participants[0].battleData.airborne).toBeDefined();
        });

        it('додатковий хід без руху не додає movementUsed', () => {
            const marked = {
                ...hero,
                actionFlags: { ...hero.actionFlags, hasExtraTurn: true },
            };

            const out = advanceTurn({
                rules: DEFAULT_RULES,
                participants: [marked, goblin],
                pending: [],
                scene: { ...scene, turnIndex: 1 },
            });

            expect(out.participants[0].battleData.movementUsed).toBeUndefined();
        });

        it('після додаткового ходу починається новий раунд', () => {
            const first = advanceTurn({
                rules: DEFAULT_RULES,
                participants: [
                    {
                        ...hero,
                        actionFlags: {
                            ...hero.actionFlags,
                            hasExtraTurn: true,
                        },
                    },
                    goblin,
                ],
                pending: [],
                scene: { ...scene, turnIndex: 1 },
            });

            const second = advanceTurn({
                rules: DEFAULT_RULES,
                participants: first.participants,
                pending: [],
                scene: {
                    ...scene,
                    ...first.scene,
                    turnIndex: 0,
                } as typeof scene,
            });

            expect(second.scene.round).toBe(2);
            expect(
                second.participants.every(
                    (p) => p.actionFlags.hasExtraTurn === false
                )
            ).toBe(true);
        });

        it('успішна мораль у самому додатковому ході не дає ще одного — раунд закінчується', () => {
            const inExtra = {
                ...hero,
                battleData: { ...hero.battleData, extraTurnActive: true },
            };

            const out = advanceTurn({
                rules: DEFAULT_RULES,
                participants: [inExtra, goblin],
                pending: [],
                scene: {
                    ...scene,
                    turnIndex: 0,
                    sceneState: pendingSlot(moraleExtra),
                },
            });

            expect(out.scene.round).toBe(2);
            expect(
                out.participants.every((p) => !p.actionFlags.hasExtraTurn)
            ).toBe(true);
        });
    });

    it("expireAtTurnEnd effects end with the owner's first full turn, not the turn they were applied in", () => {
        const withE = (armed: boolean) => ({
            ...hero,
            battleData: {
                ...hero.battleData,
                activeEffects: [
                    makeEffect('x', {
                        type: 'debuff',
                        duration: 2,
                        expireAtTurnEnd: true,
                        armed,
                    }),
                ],
            },
        });

        expect(
            advanceTurn({
                rules: DEFAULT_RULES,
                participants: [withE(true), goblin],
                pending: [],
                scene,
            }).participants[0].battleData.activeEffects
        ).toEqual([]);
        expect(
            advanceTurn({
                rules: DEFAULT_RULES,
                participants: [withE(false), goblin],
                pending: [],
                scene,
            }).participants[0].battleData.activeEffects
        ).toHaveLength(1);
    });

    it("timed effects count down at the end of the owner's turn and log the expiry", () => {
        const withE = {
            ...hero,
            battleData: {
                ...hero.battleData,
                activeEffects: [
                    makeEffect('a', {
                        name: "Кам'яна шкіра",
                        duration: 1,
                        armed: true,
                    }),
                    makeEffect('b', { duration: 2, armed: true }),
                ],
            },
        };

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [withE, goblin],
            pending: [],
            scene,
        });

        expect(
            out.participants[0].battleData.activeEffects.map((e) => [
                e.id,
                e.duration,
            ])
        ).toEqual([['b', 1]]);
        expect(
            out.actions.some((a) => eventTextOf(a).includes("Кам'яна шкіра"))
        ).toBe(true);
    });
});

describe('резерв', () => {
    const imp = createMockParticipant({
        basicInfo: {
            ...base.basicInfo,
            id: 'imp',
            side: ParticipantSide.ENEMY,
            controlledBy: 'dm',
        },
        battleData: { ...base.battleData, reserved: true },
    });

    it('резерв не входить у чергу на новому раунді й лишається в pending', () => {
        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, goblin],
            pending: [imp],
            scene: { ...scene, turnIndex: 1 },
        });

        expect(out.scene.round).toBe(2);
        expect(out.participants.map((p) => p.basicInfo.id)).not.toContain(
            'imp'
        );
        expect(out.pending.map((p) => p.basicInfo.id)).toEqual(['imp']);
    });

    it('видимі вороги мертві, ворог у резерві — бій не завершується', () => {
        const dead = {
            ...goblin,
            combatStats: {
                ...goblin.combatStats,
                currentHp: 0,
                status: 'dead' as const,
            },
        };

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, dead],
            pending: [imp],
            scene,
        });

        expect(out.scene.status).toBe('active');
        expect(out.scene.completedAt).toBeUndefined();
        expect(out.pending).toHaveLength(1);
    });

    it('знімає revealPending з учасника, чий хід почався', () => {
        const revealed = {
            ...imp,
            battleData: { ...base.battleData, revealPending: true },
        };

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, revealed, goblin],
            pending: [],
            scene,
        });

        expect(out.scene.turnIndex).toBe(1);
        expect(out.participants[1].battleData.revealPending).toBeUndefined();
    });

    it('revealPending знімається з пропущеного (непритомного) учасника', () => {
        const down = {
            ...imp,
            combatStats: {
                ...base.combatStats,
                currentHp: 0,
                status: 'unconscious' as const,
            },
            battleData: { ...base.battleData, revealPending: true },
        };

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, down, goblin],
            pending: [],
            scene,
        });

        expect(out.scene.turnIndex).toBe(2);
        expect(out.participants[1].battleData.revealPending).toBeUndefined();
    });

    it('revealPending знімається з усіх при новому раунді', () => {
        const stale = {
            ...goblin,
            battleData: { ...goblin.battleData, revealPending: true },
        };

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, stale],
            pending: [],
            scene: { ...scene, turnIndex: 1 },
        });

        expect(out.scene.round).toBe(2);
        expect(out.participants.every((p) => !p.battleData.revealPending)).toBe(
            true
        );
    });

    it('розкритий під час додаткового ходу ходить з наступного раунду, ніхто не ходить двічі в старому', () => {
        const extra = {
            ...hero,
            battleData: { ...hero.battleData, extraTurnActive: true },
        };

        const revealed = {
            ...imp,
            battleData: { ...base.battleData, revealPending: true },
        };

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [extra, revealed, goblin],
            pending: [],
            scene,
        });

        expect(out.scene.round).toBe(scene.round + 1);
        expect(out.participants.every((p) => !p.battleData.revealPending)).toBe(
            true
        );
    });

    describe('очікування рішення ДМ (awaiting)', () => {
        const withInit = (p: typeof hero, n: number) => ({
            ...p,
            abilities: { ...p.abilities, initiative: n, baseInitiative: n },
        });

        const deadGob = {
            ...withInit(goblin, 30),
            combatStats: {
                ...goblin.combatStats,
                currentHp: 0,
                status: 'dead' as const,
            },
        };

        it('новий раунд не починається з мертвого учасника', () => {
            const ally2 = withInit(
                createMockParticipant({
                    basicInfo: { ...base.basicInfo, id: 'ally2' },
                }),
                5
            );

            const out = advanceTurn({
                rules: DEFAULT_RULES,
                participants: [deadGob, withInit(hero, 10), ally2],
                pending: [imp],
                scene: { ...scene, turnIndex: 2 },
            });

            expect(out.scene.round).toBe(2);
            expect(out.scene.status).toBe('active');
            expect(
                out.participants[out.scene.turnIndex ?? -1]?.basicInfo.id
            ).toBe('hero');
        });

        it('берсерк у наступному слоті не діє автоматично', () => {
            const berserk = makeEffect('b', {
                effects: [{ type: 'berserk', value: 50 }] as never,
            });

            const rager = createMockParticipant({
                basicInfo: { ...base.basicInfo, id: 'rager' },
                battleData: { ...base.battleData, activeEffects: [berserk] },
            });

            const out = advanceTurn({
                rules: DEFAULT_RULES,
                participants: [
                    withInit(hero, 20),
                    withInit(rager, 10),
                    deadGob,
                ],
                pending: [imp],
                scene,
            });

            expect(out.scene.turnIndex).toBe(1);
            expect(
                out.actions.filter((a) => a.id.startsWith('berserk'))
            ).toEqual([]);
        });

        it('обидві сторони на полі полягли, у резерві хтось є — цикл не крутить раунди', () => {
            const deadHero = {
                ...withInit(hero, 10),
                combatStats: {
                    ...hero.combatStats,
                    currentHp: 0,
                    status: 'dead' as const,
                },
            };

            const out = advanceTurn({
                rules: DEFAULT_RULES,
                participants: [deadGob, deadHero],
                pending: [imp],
                scene,
            });

            expect(out.scene.round).toBeLessThanOrEqual(2);
            expect(
                out.actions.filter((a) => a.id.startsWith('triggers-round'))
            ).toEqual([]);
        });

        it('перемога під час циклу зупиняє бій', () => {
            const out = advanceTurn({
                rules: DEFAULT_RULES,
                participants: [hero, deadGob],
                pending: [],
                scene,
            });

            expect(out.scene.status).toBe('completed');
        });
    });
});

describe('небезпека на початку ходу в advanceTurn', () => {
    const fire = {
        kind: 'hazard' as const,
        label: 'Вогонь',
        damage: { amount: 5, type: 'fire' },
    };

    const placed = (p: typeof hero, hp = 20) => ({
        ...p,
        combatStats: { ...p.combatStats, currentHp: hp },
        battleData: { ...p.battleData, position: { x: 1, y: 1 } },
    });

    const map: BattleMapConfig = {
        cols: 10,
        rows: 10,
        background: null,
        opacity: 0.3,
        terrain: { '1:1': fire },
    };

    it('шкода потрапляє в журнал з hpChanges', () => {
        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, placed(goblin)],
            pending: [],
            scene,
            map,
            rng: () => 0,
        });

        const entry = out.actions.find((a) =>
            eventTextOf(a).includes('«Вогонь»')
        );

        expect(entry?.hpChanges).toEqual([
            expect.objectContaining({
                participantId: 'gob',
                oldHp: 20,
                newHp: 15,
                change: 5,
            }),
        ]);
        expect(out.participants[1].combatStats.currentHp).toBe(15);
    });

    it('лише небезпека — окремий запис з actionDetails.hazard, без запису DOT', () => {
        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, placed(goblin)],
            pending: [],
            scene,
            map,
            rng: () => 0,
        });

        expect(
            out.actions.some(
                (a) => a.actionDetails.damageRolls?.[0]?.dice === 'DOT'
            )
        ).toBe(false);
        expect(
            out.actions.find((a) => a.actionDetails.hazard)?.actionDetails
                .hazard
        ).toEqual({ label: 'Вогонь', damageType: 'fire', damage: 5 });
    });

    it('DoT і небезпека — два записи, сума змін HP дорівнює загальній втраті', () => {
        const burning = {
            ...placed(goblin),
            battleData: {
                ...placed(goblin).battleData,
                activeEffects: [
                    makeEffect('burn', {
                        name: 'Опік',
                        type: 'debuff' as const,
                        dotDamage: { damagePerRound: 3, damageType: 'fire' },
                    }),
                ],
            },
        };

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, burning],
            pending: [],
            scene,
            map,
            rng: () => 0,
        });

        const dot = out.actions.find(
            (a) => a.actionDetails.damageRolls?.[0]?.dice === 'DOT'
        );

        const hazard = out.actions.find((a) => a.actionDetails.hazard);

        expect(dot?.hpChanges).toEqual([
            expect.objectContaining({ oldHp: 20, newHp: 17, change: 3 }),
        ]);
        expect(hazard?.hpChanges).toEqual([
            expect.objectContaining({ oldHp: 17, newHp: 12, change: 5 }),
        ]);

        const dotIndex = out.actions.findIndex((a) => a === dot);

        expect(dotIndex).toBeGreaterThanOrEqual(0);
        expect(dotIndex).toBeLessThan(
            out.actions.findIndex((a) => a === hazard)
        );
        expect(
            (dot?.hpChanges[0].change ?? 0) + (hazard?.hpChanges[0].change ?? 0)
        ).toBe(20 - out.participants[1].combatStats.currentHp);
    });

    it('HoT після небезпеки входить у запис небезпеки', () => {
        const healing = {
            ...placed(goblin),
            battleData: {
                ...placed(goblin).battleData,
                activeEffects: [
                    makeEffect('regen', {
                        name: 'Регенерація',
                        hotHeal: { healPerRound: 2 },
                    }),
                ],
            },
        };

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, healing],
            pending: [],
            scene,
            map,
            rng: () => 0,
        });

        const hazard = out.actions.find((a) => a.actionDetails.hazard);

        expect(hazard?.hpChanges).toEqual([
            expect.objectContaining({ oldHp: 20, newHp: 17, change: 3 }),
        ]);
        expect(out.participants[1].combatStats.currentHp).toBe(17);
    });

    it('виживання після смертельної небезпеки — запис показує живого, без FX смерті', () => {
        const survive = resolved({
            trigger: { event: 'lethalDamage' },
            limits: { perBattle: 1 },
            effects: [{ kind: 'heal', amount: 1, revive: true }],
        });

        const tough = {
            ...placed(goblin, 3),
            battleData: {
                ...placed(goblin, 3).battleData,
                resolvedAbilities: [survive],
            },
        };

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, tough],
            pending: [],
            scene,
            map,
            rng: () => 0,
        });

        const hazard = out.actions.find((a) => a.actionDetails.hazard);

        expect(out.participants[1].combatStats).toMatchObject({
            currentHp: 1,
            status: 'active',
        });
        expect(hazard?.hpChanges).toEqual([
            expect.objectContaining({ oldHp: 3, newHp: 1, change: 2 }),
        ]);
        expect(
            mapAction(hazard as BattleAction).some(
                (f) => f.archetype === 'death'
            )
        ).toBe(false);
    });

    it('смертельна шкода валить учасника', () => {
        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [hero, placed(goblin, 3)],
            pending: [],
            scene,
            map,
            rng: () => 0,
        });

        expect(out.participants[1].combatStats.status).toBe('unconscious');
    });

    it('небезпека, що скінчилася з минулим раундом, у новому не шкодить', () => {
        const expiring: BattleMapConfig = {
            ...map,
            terrain: { '1:1': { ...fire, untilRound: 1 } },
        };

        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: [placed(hero), goblin],
            pending: [],
            scene: { ...scene, turnIndex: 1 },
            map: expiring,
            rng: () => 0,
        });

        expect(out.scene.round).toBe(2);
        expect(out.participants[0].combatStats.currentHp).toBe(20);
    });
});

describe('детермінований контракт turn loop', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-10-27T12:00:00Z'));
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it('зберігає повних participants, events, round wrap, summons/reserve та RNG order', () => {
        const active = {
            ...hero,
            battleData: {
                ...hero.battleData,
                position: { x: 1, y: 1 },
                pools: {
                    breath: {
                        label: 'Подих',
                        max: 1,
                        rest: null,
                        recharge: 5 as const,
                    },
                },
                abilityUsage: {
                    breath: { battle: 1, round: 0, turn: 0, lastRound: 1 },
                },
                activeEffects: [
                    makeEffect('burn', {
                        dotDamage: { damagePerRound: 2, damageType: 'fire' },
                    }),
                    makeEffect('regen', { hotHeal: { healPerRound: 1 } }),
                    makeEffect('expired', {
                        duration: 1,
                        countdownAtTurnStart: true,
                    }),
                ],
                resolvedAbilities: [
                    resolved({
                        id: 'heal',
                        trigger: { event: 'turnStart' },
                        limits: { chance: 50 },
                        effects: [{ kind: 'heal', amount: 1, target: 'self' }],
                    }),
                ],
            },
        };

        const enemy = {
            ...goblin,
            battleData: {
                ...goblin.battleData,
                activeEffects: [
                    makeEffect('end-expiry', { duration: 1, armed: true }),
                ],
                resolvedAbilities: [
                    resolved({
                        id: 'round',
                        trigger: { event: 'roundStart' },
                        limits: { chance: 50 },
                        effects: [{ kind: 'heal', amount: 1, target: 'self' }],
                    }),
                ],
            },
        };

        const summon = createMockParticipant({
            basicInfo: { ...base.basicInfo, id: 'summon' },
            abilities: { ...base.abilities, initiative: 1, baseInitiative: 1 },
        });

        const reserve = {
            ...summon,
            basicInfo: {
                ...summon.basicInfo,
                id: 'reserve',
                side: ParticipantSide.ENEMY,
            },
            battleData: { ...summon.battleData, reserved: true },
        };

        const values = [0.31, 0.92, 0.14, 0.27];

        let i = 0;

        const rng = vi.fn(() => {
            if (i >= values.length) throw new Error('Unexpected RNG call');

            return values[i++];
        });

        const out = advanceTurn({
            participants: [active, enemy],
            pending: [summon, reserve],
            scene: { ...scene, turnIndex: 1 },
            rng,
            rules: DEFAULT_RULES,
            map: {
                cols: 10,
                rows: 10,
                background: null,
                opacity: 0.3,
                terrain: {
                    '1:1': {
                        kind: 'hazard',
                        label: 'Вогонь',
                        damage: { dice: '1d6', type: 'fire' },
                    },
                },
            },
        });

        expect(rng).toHaveBeenCalledTimes(values.length);
        expect({
            out,
            rngCalls: rng.mock.results.map((r) => r.value),
        }).toMatchSnapshot();
        expect(out.scene).toMatchObject({ round: 2, turnIndex: 0 });
        expect(out.pending.map((p) => p.basicInfo.id)).toEqual(['reserve']);
    });
});
