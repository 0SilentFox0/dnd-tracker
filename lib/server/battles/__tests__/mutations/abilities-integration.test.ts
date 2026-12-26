import { describe, expect, it } from 'vitest';

import { context, participant } from './fixtures';

import '@/lib/server/systems/registry';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { attackBodySchema } from '@/lib/schemas/battle/battles';
import { attackMutation } from '@/lib/server/battles/mutations/attack/attack-mutation';
import { bonusActionMutation } from '@/lib/server/battles/mutations/bonus-action/bonus-action-mutation';
import { nextTurnMutation } from '@/lib/server/battles/mutations/next-turn/next-turn-mutation';
import { courageIn, withCourage } from '@/lib/test/courage';
import { resolved, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import { eventTextOf } from '@/lib/utils/battle/log/__tests__/event-text';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { seedReadyMechanics } from '@/lib/utils/rules/mechanics/ready/seed';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

const sword = {
    id: 'sword',
    name: 'Меч',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d8',
    damageType: 'slashing',
};

function withAbilities(
    p: BattleParticipant,
    abilities: ResolvedAbility[]
): BattleParticipant {
    return {
        ...p,
        battleData: { ...p.battleData, resolvedAbilities: abilities },
    };
}

function makeHero(abilities: ResolvedAbility[] = []): BattleParticipant {
    const base = participant('hero', { controlledBy: 'user-1', name: 'Герой' });

    return withAbilities(
        { ...base, battleData: { ...base.battleData, attacks: [sword] } },
        abilities
    );
}

function makeGoblin(
    id: string,
    hp: number,
    abilities: ResolvedAbility[] = []
): BattleParticipant {
    const base = participant(id, {
        side: ParticipantSide.ENEMY,
        controlledBy: 'dm',
        name: id,
    });

    return withAbilities(
        {
            ...base,
            combatStats: {
                ...base.combatStats,
                maxHp: Math.max(hp, 20),
                currentHp: hp,
            },
        },
        abilities
    );
}

const attack = (ctx: BattleMutationContext, targetId = 'gob') =>
    attackMutation(
        ctx,
        attackBodySchema.parse({
            attackerId: 'hero',
            targetId,
            attackId: 'sword',
            d20Roll: 15,
            damageRolls: [8],
        })
    );

const find = (ps: BattleParticipant[], id: string) => {
    const p = ps.find((x) => x.basicInfo.id === id);

    if (!p) throw new Error(`${id} missing`);

    return p;
};

const COUNTER_BLOW = mechanicAbilities(
    seedReadyMechanics({ system: { key: 'homm' } }, DEFAULT_RULES),
    'units'
);

describe('abilities through mutations', () => {
    it('DOT на влучання тікає на початку ходу цілі', async () => {
        const bleed = resolved({
            trigger: { event: 'hit', role: 'attacker' },
            effects: [
                {
                    kind: 'dot',
                    damagePerRound: 3,
                    damageType: 'bleed',
                    duration: { rounds: 2 },
                    target: 'eventTarget',
                },
            ],
        });

        const hit = await attack(
            context({
                participants: [makeHero([bleed]), makeGoblin('gob', 100)],
            })
        );

        const hpAfterHit = find(hit.participants, 'gob').combatStats.currentHp;

        expect(
            find(hit.participants, 'gob').battleData.activeEffects[0].dotDamage
                ?.damagePerRound
        ).toBe(3);

        const next = nextTurnMutation(
            context({ participants: hit.participants })
        );

        expect(find(next.participants, 'gob').combatStats.currentHp).toBe(
            hpAfterHit - 3
        );
        expect(next.events.some((e) => eventTextOf(e).includes('bleed'))).toBe(
            true
        );
    });

    it('відсіч цілі — один раз між її ходами', async () => {
        const base = makeGoblin('gob', 100);

        const gob = {
            ...base,
            battleData: {
                ...base.battleData,
                attacks: [sword],
                resolvedAbilities: COUNTER_BLOW,
            },
        };

        const first = await attack(
            context({ participants: [makeHero(), gob], rng: seq(0.85) })
        );

        const heroHp = find(first.participants, 'hero').combatStats.currentHp;

        expect(heroHp).toBeLessThan(20);
        expect(first.events.map((e) => e.type)).toEqual([
            'attack',
            'retaliation',
        ]);

        const refreshed = first.participants.map((p) =>
            p.basicInfo.id === 'hero'
                ? {
                      ...p,
                      actionFlags: { ...p.actionFlags, hasUsedAction: false },
                  }
                : p
        );

        const second = await attack(
            context({ participants: refreshed, rng: seq(0.85) })
        );

        expect(find(second.participants, 'hero').combatStats.currentHp).toBe(
            heroHp
        );
    });

    it('виживання з 1 HP один раз за бій', async () => {
        const survive = resolved({
            trigger: { event: 'lethalDamage' },
            limits: { perBattle: 1 },
            effects: [{ kind: 'heal', amount: 1, revive: true }],
        });

        const first = await attack(
            context({
                participants: [makeHero(), makeGoblin('gob', 2, [survive])],
            })
        );

        expect(find(first.participants, 'gob').combatStats).toMatchObject({
            currentHp: 1,
            status: 'active',
        });

        const refreshed = first.participants.map((p) =>
            p.basicInfo.id === 'hero'
                ? {
                      ...p,
                      actionFlags: { ...p.actionFlags, hasUsedAction: false },
                  }
                : p
        );

        const second = await attack(context({ participants: refreshed }));

        expect(find(second.participants, 'gob').combatStats.status).not.toBe(
            'active'
        );
    });

    it('смерть ворога знижує мораль його союзників рівно раз', async () => {
        const mourn = resolved({
            trigger: { event: 'kill', role: 'victimSide' },
            effects: [
                {
                    kind: 'changeScale',
                    scale: 'courage',
                    op: 'add',
                    amount: -1,
                },
            ],
        });

        const out = await attack(
            context({
                participants: [
                    makeHero(),
                    makeGoblin('gob', 2),
                    withCourage(makeGoblin('gob2', 20, [mourn]), 0),
                ],
            })
        );

        expect(courageIn(find(out.participants, 'gob2'))).toBe(-1);
    });

    it('бонусна дія з perTurn скидається на наступному ході власника', async () => {
        const rally = resolved({
            id: 'r',
            trigger: { event: 'bonusAction' },
            limits: { perTurn: 1 },
            effects: [
                { kind: 'changeScale', scale: 'courage', op: 'add', amount: 1 },
            ],
        });

        const used = await bonusActionMutation(
            context({
                participants: [makeHero([rally]), makeGoblin('gob', 100)],
            }),
            { participantId: 'hero', abilityKey: rally.key }
        );

        expect(
            find(used.participants, 'hero').battleData.abilityUsage?.[rally.key]
                .turn
        ).toBe(1);

        const toGoblin = nextTurnMutation(
            context({ participants: used.participants })
        );

        const ctxGoblinTurn = context({ participants: toGoblin.participants });

        const back = nextTurnMutation({
            ...ctxGoblinTurn,
            scene: { ...ctxGoblinTurn.scene, turnIndex: 1 },
        });

        expect(
            find(back.participants, 'hero').battleData.abilityUsage?.[rally.key]
                .turn
        ).toBe(0);
    });
});
