import { describe, expect, it } from 'vitest';

import {
    AttackType,
    CombatStatus,
    ParticipantSide,
} from '@/lib/constants/battle';
import { resolved, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import type { Ability, AnyEffect } from '@/lib/utils/abilities/schema';
import { SWORD,swordUnit } from '@/lib/utils/battle/attack/__tests__/helpers';
import { counterStrike } from '@/lib/utils/battle/attack/counter-strike';
import { runAttackPhase } from '@/lib/utils/battle/attack-phase/run-attack-phase';
import {
    answerStrikeBacks,
    dropLostStrikes,
} from '@/lib/utils/battle/attack-phase/strike-back';
import { openChecksOf } from '@/lib/utils/battle/checks/queue';
import { resetTurnState } from '@/lib/utils/battle/turn/turn-state';
import { redactParticipantsForViewer } from '@/lib/utils/battle/view/redaction/redact-participants';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { PendingStrike } from '@/types/battle/checks';

const rulesOf = (system: Ruleset['system']): Ruleset => ({
    ...DEFAULT_RULES,
    system,
});

const BARE = rulesOf({ key: 'dnd5e' });

const STRIKE = { kind: 'strikeBack', usesReaction: false } as AnyEffect;

const REACT = { kind: 'strikeBack', usesReaction: true } as AnyEffect;

type Over = Partial<Omit<Ability, 'effects'>> & { effects?: AnyEffect[] };

const blow = ({ effects = [STRIKE], ...over }: Over = {}) =>
    resolved({
        trigger: { event: 'attack', phase: 'after', role: 'target' },
        rolls: 'auto',
        effects,
        ...over,
    });

const BOW: BattleAttack = { ...SWORD, id: 'bow', type: AttackType.RANGED };

const flag = (name: string, extra: object = {}) =>
    resolved(
        {
            id: name,
            trigger: { event: 'passive' },
            effects: [{ kind: 'flag', flag: name, ...extra } as AnyEffect],
        },
        { id: name }
    );

const attacker = (abilities = [] as ReturnType<typeof resolved>[]) => {
    const p = swordUnit('a', ParticipantSide.ALLY, abilities);

    return {
        ...p,
        battleData: { ...p.battleData, attacks: [SWORD, BOW] },
    };
};

const defender = (
    abilities = [blow()],
    flags: Partial<BattleParticipant['actionFlags']> = {}
) => {
    const p = swordUnit('d', ParticipantSide.ENEMY, abilities);

    return { ...p, actionFlags: { ...p.actionFlags, ...flags } };
};

const withHp = (p: BattleParticipant, currentHp: number) => ({
    ...p,
    combatStats: {
        ...p.combatStats,
        currentHp,
        ...(!currentHp && { status: CombatStatus.UNCONSCIOUS }),
    },
});

interface Swing {
    d20?: number;
    attackId?: string;
    rules?: Ruleset;
    rng?: () => number;
}

function swing(
    order: BattleParticipant[],
    { d20 = 15, attackId = 'sw', rules = BARE, rng = seq(0.85) }: Swing = {}
) {
    const phase = runAttackPhase({
        battle: {
            // every swing is a fresh turn of the attacker
            initiativeOrder: order.map((p) =>
                p.basicInfo.id === 'a'
                    ? {
                          ...p,
                          actionFlags: {
                              ...p.actionFlags,
                              hasUsedAction: false,
                          },
                      }
                    : p
            ),
            currentRound: 1,
            currentTurnIndex: 0,
        },
        data: {
            attackerId: 'a',
            targetId: 'd',
            attackId,
            d20Roll: d20,
            damageRolls: [4],
        },
        battleId: 'b1',
        userId: 'dm',
        isDM: true,
        rules,
        rng,
    });

    const get = (id: string) =>
        phase.finalInitiativeOrder.find((p) => p.basicInfo.id === id)!;

    return {
        order: phase.finalInitiativeOrder,
        actions: phase.allBattleActions,
        answered: phase.allBattleActions.length - 1,
        a: get('a'),
        d: get('d'),
    };
}

const usedOf = (p: BattleParticipant) =>
    p.battleData.abilityUsage?.[blow().key];

describe('strikeBack in an attack', () => {
    it('answers a melee attack with one more action', () => {
        const r = swing([attacker(), defender()]);

        expect(r.answered).toBe(1);
        expect(r.a.combatStats.currentHp).toBeLessThan(300);
        expect(r.actions[1].actorId).toBe('d');
        expect(r.d.actionFlags.hasUsedReaction).toBe(false);
    });

    it('keeps to the limits of the mechanic', () => {
        const limited = blow({ limits: { perRound: 1 } });

        const first = swing([attacker(), defender([limited])]);

        const second = swing(first.order);

        expect([first.answered, second.answered]).toEqual([1, 0]);
    });

    it('costs nothing when the reaction is spent', () => {
        const r = swing([
            attacker(),
            defender([blow({ effects: [REACT] })], { hasUsedReaction: true }),
        ]);

        expect(r.answered).toBe(0);
        expect(usedOf(r.d)?.round).toBe(0);
    });

    it('costs nothing when there is no weapon to answer a ranged attack', () => {
        const r = swing([attacker(), defender()], { attackId: 'bow' });

        expect(r.answered).toBe(0);
        expect(usedOf(r.d)).toMatchObject({ battle: 0, round: 0, turn: 0 });
    });

    it('costs nothing when the owner is downed by the strike', () => {
        const r = swing([attacker(), withHp(defender(), 3)]);

        expect(r.answered).toBe(0);
        expect(usedOf(r.d)?.round ?? 0).toBe(0);
    });

    it('never chains when both sides strike back', () => {
        const r = swing([attacker([blow()]), defender()]);

        expect(r.answered).toBe(1);
        expect(usedOf(r.a)).toBeUndefined();
    });

    it('gives one answer to one strike of two mechanics', () => {
        const second = resolved({ ...blow(), id: 'b' }, { id: 's2' });

        const r = swing([attacker(), defender([blow(), second])]);

        expect(r.answered).toBe(1);
        expect(r.d.battleData.abilityUsage?.[second.key]?.round).toBe(0);
    });

    it('stays out when a module hook answered the strike', () => {
        const r = swing([attacker(), defender()], {
            rules: rulesOf({ key: 'dnd5e', modules: ['retaliation'] }),
        });

        expect(r.answered).toBe(1);
        expect(usedOf(r.d)?.round).toBe(0);
    });

    it('stays out after a critical miss', () => {
        const r = swing([attacker(), defender()], { d20: 1 });

        expect(r.answered).toBe(0);
        expect(usedOf(r.d)?.round).toBe(0);
    });

    it('lets a heal of the same ability keep its limit', () => {
        const both = blow({
            effects: [{ kind: 'heal', amount: 5 } as AnyEffect, STRIKE],
            limits: { perRound: 1 },
        });

        const first = swing([attacker(), withHp(defender([both]), 100)], {
            attackId: 'bow',
        });

        const second = swing(first.order, { attackId: 'bow' });

        expect(first.answered).toBe(0);
        expect(usedOf(second.d)?.round).toBe(1);
    });

    it('strikes from a successful check the server rolls', () => {
        const check = {
            kind: 'check',
            dice: '1d10',
            atLeast: 5,
            success: [STRIKE],
        } as unknown as AnyEffect;

        const r = swing([attacker(), defender([blow({ effects: [check] })])]);

        expect(r.answered).toBe(1);
    });
});

describe('strikeBack paid by the reaction', () => {
    const react = () => blow({ effects: [REACT] });

    it('is counted and answered once until the own turn', () => {
        const first = swing([attacker(), defender([react()])]);

        const second = swing(first.order);

        expect([first.answered, second.answered]).toEqual([1, 0]);
        expect(first.d.battleData.strikeBacks).toBe(1);
        expect(first.d.actionFlags.hasUsedReaction).toBe(true);
        expect(
            resetTurnState(first.d, { rules: BARE }).strikeBacks
        ).toBe(0);
    });

    it('spends the reaction on the last of the extra answers', () => {
        const extra = flag('extraRetaliations', { count: 1 });

        const first = swing([attacker(), defender([react(), extra])]);

        const second = swing(first.order);

        const third = swing(second.order);

        expect(first.d.actionFlags.hasUsedReaction).toBe(false);
        expect(second.d.actionFlags.hasUsedReaction).toBe(true);
        expect([first.answered, second.answered, third.answered]).toEqual([
            1, 1, 0,
        ]);
    });

    it('counts nothing with unlimited answers', () => {
        const r = swing([
            attacker(),
            defender([react(), flag('unlimitedRetaliation')], {
                hasUsedReaction: true,
            }),
        ]);

        expect(r.answered).toBe(1);
        expect(r.d.battleData.strikeBacks).toBeUndefined();
    });

    it('is silent against an attacker that cannot be struck back', () => {
        const r = swing([
            attacker([flag('noRetaliation')]),
            defender([react()]),
        ]);

        expect(r.answered).toBe(0);
        expect(r.d.actionFlags.hasUsedReaction).toBe(false);
        expect(r.d.battleData.strikeBacks).toBeUndefined();
    });

    it('answers only the first strike of a series', () => {
        const strike = () => ({
            participants: [attacker(), defender()],
            actions: [],
        });

        const answer = (usesReaction: boolean) => {
            let struck = false;

            answerStrikeBacks({
                participants: [attacker(), defender()],
                attackerId: 'a',
                defenderId: 'd',
                attackKind: AttackType.MELEE,
                round: 1,
                rules: BARE,
                context: { first: false, blocked: false },
                requests: [
                    {
                        ownerId: 'd',
                        ability: blow(),
                        usesReaction,
                        refundable: true,
                    },
                ],
                strike: () => {
                    struck = true;

                    return strike();
                },
            });

            return struck;
        };

        expect(answer(true)).toBe(false);
        expect(answer(false)).toBe(true);
    });
});

describe('strikeBack waiting for a person', () => {
    const waiting = () =>
        swing(
            [
                attacker(),
                defender([blow({ rolls: 'player', effects: [REACT] })]),
            ],
            {
                rng: () => {
                    throw new Error('silent roll');
                },
            }
        );

    const entryOf = (p: BattleParticipant) =>
        openChecksOf(p)[0] as PendingStrike;

    it('queues the strike with the limit and the reaction already spent', () => {
        const r = waiting();

        expect(r.answered).toBe(0);
        expect(r.a.combatStats.currentHp).toBe(300);
        expect(openChecksOf(r.d)).toHaveLength(1);
        expect(entryOf(r.d)).toMatchObject({ kind: 'strike', targetId: 'a' });
        expect(r.d.actionFlags.hasUsedReaction).toBe(true);
    });

    it('names an unrenamed ready mechanic by its translation key', () => {
        const mechanic = READY_MECHANICS.counterBlow.build(BARE);

        const abilities = mechanicAbilities(
            {
                customMechanics: {
                    ...BARE.customMechanics,
                    list: [
                        {
                            ...mechanic,
                            ability: { ...mechanic.ability, rolls: 'player' },
                        },
                    ],
                },
            },
            'units'
        );

        const r = swing([attacker(), defender(abilities)]);

        expect(entryOf(r.d).ability.label).toMatchObject({
            message: 'rules.readyMechanics.counterBlow.name',
        });
    });

    it('keeps a reaction spent on something else when it is taken back', () => {
        const extra = flag('extraRetaliations', { count: 1 });

        const r = swing([
            attacker(),
            defender([blow({ rolls: 'player', effects: [REACT] }), extra]),
        ]);

        const spent = {
            ...r.d,
            actionFlags: { ...r.d.actionFlags, hasUsedReaction: true },
        };

        const [, d] = dropLostStrikes(
            [withHp(r.a, 0), spent],
            [entryOf(r.d)]
        );

        expect(d.actionFlags.hasUsedReaction).toBe(true);
        expect(d.battleData.strikeBacks).toBe(0);
    });

    it('takes it back when a side has fallen by the end of the attack', () => {
        const r = waiting();

        const down = [r.a, withHp(r.d, 0)];

        const [, d] = dropLostStrikes(down, [entryOf(r.d)]);

        expect(d.battleData.pendingChecks).toBeUndefined();
        expect(d.battleData.strikeBacks).toBe(0);
        expect(d.actionFlags.hasUsedReaction).toBe(false);
        expect(usedOf(d)?.battle).toBe(0);
    });

    it('tells the others only who waits and for what', () => {
        const r = waiting();

        const [, seen] = redactParticipantsForViewer(
            {
                userId: 'somebody',
                isDM: false,
                readOnly: false,
                canSeeEnemyHp: false,
            },
            r.order,
            BARE
        );

        expect(seen.battleData.pendingChecks?.[0]).toMatchObject({
            targetId: '',
            ability: { name: 'Вміння' },
        });
        expect(seen.battleData.strikeBacks).toBeUndefined();
    });
});

describe('entered dice of a strike back', () => {
    const entered = (
        system: Ruleset['system'],
        dice: Parameters<typeof counterStrike>[0]['entered'],
        abilities = [] as ReturnType<typeof resolved>[]
    ) =>
        counterStrike({
            participants: [attacker(), defender(abilities)],
            attackerId: 'a',
            defenderId: 'd',
            attack: SWORD,
            round: 1,
            battleId: 'b1',
            rng: seq(0.5),
            rules: rulesOf(system),
            entered: dice,
        })!.battleAction;

    it.each([
        { key: 'dnd5e' },
        { key: 'dnd5e', modules: ['retaliation'] },
        { key: 'homm' },
        { key: 'wfrp' },
    ] as Ruleset['system'][])('shows the thrown numbers in %j', (system) => {
        const action = entered(system, {
            manualRoll: 15,
            damageRolls: [4],
        });

        expect(action.actionDetails.attackRoll).toBe(15);
        expect(
            action.actionDetails.damageRolls?.flatMap((r) => r.results)
        ).toEqual([4]);
    });

    it('takes the lower of two dice with disadvantage', () => {
        const action = entered(
            { key: 'dnd5e' },
            {
                manualRoll: 15,
                roll: { advantage: 3, disadvantage: 3 },
                damageRolls: [4],
            },
            [flag('disadvantage', { attackKind: 'all' })]
        );

        expect(action.actionDetails.attackRoll).toBe(3);
    });

    it('deals nothing on an entered miss', () => {
        const action = entered({ key: 'dnd5e' }, { manualRoll: 2 });

        expect(action.actionDetails.totalDamage ?? 0).toBe(0);
    });
});
