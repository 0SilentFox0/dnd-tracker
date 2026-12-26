import { describe, expect, it } from 'vitest';

import {
    CombatStatus,
    ParticipantSide,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { runAdvanceTurnLoop } from '@/lib/utils/battle/turn/run-advance-turn-loop';
import { tickDots } from '@/lib/utils/battle/turn/start/dot-tick';
import { processStartOfTurn } from '@/lib/utils/battle/turn/start/turn-start';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ResolvedAbility } from '@/types/abilities';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const DEATH_SAVES: Ruleset = {
    ...DEFAULT_RULES,
    deathSaves: {
        ...DEFAULT_RULES.deathSaves,
        enabled: true,
        unitsDieAtZero: true,
    },
};

const burn = (
    damagePerRound: number,
    over: Partial<NonNullable<ActiveEffect['dotDamage']>> = {},
    id = 'burn'
) =>
    makeEffect(id, {
        type: 'debuff',
        duration: 5,
        dotDamage: { damagePerRound, damageType: 'fire', ...over },
        source: { participantId: 'foe', name: 'foe' },
    });

const bearer = (
    hp: { currentHp: number; tempHp: number; maxHp?: number },
    effects: ActiveEffect[],
    over: { unit?: boolean; abilities?: ResolvedAbility[] } = {}
): BattleParticipant => {
    const p = makeParticipant({ id: 'hero', abilities: over.abilities });

    return {
        ...p,
        basicInfo: {
            ...p.basicInfo,
            sourceType: over.unit
                ? ParticipantSourceType.UNIT
                : ParticipantSourceType.CHARACTER,
        },
        combatStats: { ...p.combatStats, maxHp: 30, ...hp },
        battleData: { ...p.battleData, activeEffects: effects },
    };
};

const foe = makeParticipant({ id: 'foe', side: ParticipantSide.ENEMY });

const start = (hero: BattleParticipant, rules: Ruleset = DEATH_SAVES) =>
    processStartOfTurn(hero, 2, [hero, foe], () => 0.5, null, rules).participant;

const atTurnEnd = (hero: BattleParticipant, rules: Ruleset = DEATH_SAVES) => {
    const r = tickDots([hero, foe], 'hero', { tick: 'turnEnd' }, {
        round: 2,
        rng: () => 0.5,
        rules,
    });

    return r.participants.find(
        (p) => p.basicInfo.id === 'hero'
    ) as BattleParticipant;
};

const passes = [
    { name: 'the start of the turn', tick: undefined, run: start },
    { name: 'a later tick', tick: 'turnEnd' as const, run: atTurnEnd },
];

describe.each(passes)('damage over time at $name', ({ tick, run }) => {
    const dot = (n: number, type = 'fire', id = type) =>
        burn(n, { damageType: type, ...(tick && { tick }) }, id);

    it('takes the temporary hit points first', () => {
        const after = run(bearer({ currentHp: 4, tempHp: 20 }, [dot(6)]));

        expect(after.combatStats).toMatchObject({
            currentHp: 4,
            tempHp: 14,
            status: CombatStatus.ACTIVE,
        });
    });

    it('the rest goes to the hit points, two effects one after the other', () => {
        const after = run(
            bearer({ currentHp: 10, tempHp: 5 }, [dot(4), dot(3, 'acid')])
        );

        expect(after.combatStats).toMatchObject({ currentHp: 8, tempHp: 0 });
    });

    it('an overkill as large as the maximum kills a hero outright', () => {
        const after = run(
            bearer({ currentHp: 4, tempHp: 2, maxHp: 10 }, [dot(16)])
        );

        expect(after.combatStats.status).toBe(CombatStatus.DEAD);
        expect(
            run(bearer({ currentHp: 4, tempHp: 2, maxHp: 10 }, [dot(15)]))
                .combatStats.status
        ).toBe(CombatStatus.UNCONSCIOUS);
    });

    it('fire kills a unit whose regeneration it switches off', () => {
        const regen = resolved({
            trigger: { event: 'turnStart' },
            effects: [
                {
                    kind: 'heal',
                    amount: 10,
                    target: 'self',
                    unlessDamagedBy: ['fire'],
                },
            ],
        });

        const troll = (type: string) =>
            run(
                bearer({ currentHp: 4, tempHp: 0 }, [dot(6, type)], {
                    unit: true,
                    abilities: [regen],
                })
            ).combatStats.status;

        expect(troll('fire')).toBe(CombatStatus.DEAD);
        expect(troll('cold')).not.toBe(CombatStatus.DEAD);
    });

    it('answers the damage that temporary hit points took', () => {
        const rage = resolved({
            trigger: { event: 'damageTaken', role: 'target' },
            effects: [
                {
                    kind: 'modifyStat',
                    stat: 'armor',
                    flat: 1,
                    target: 'self',
                    duration: { rounds: 3 },
                },
            ],
        });

        const after = run(
            bearer({ currentHp: 10, tempHp: 20 }, [dot(6)], {
                abilities: [rage],
            })
        );

        expect(after.battleData.abilityUsage?.[rage.key]?.battle).toBe(1);
    });
});

describe('the log of a burning turn', () => {
    const log = (hero: BattleParticipant) =>
        runAdvanceTurnLoop({
            initiativeOrder: [foe, hero],
            currentTurnIndex: 0,
            currentRound: 1,
            battleId: 'b',
            currentBattleLogLength: 0,
            pendingSummons: [],
            rng: () => 0.5,
            map: null,
            rules: DEATH_SAVES,
        }).newLogEntries.find((e) => e.id.startsWith('turn-'));

    it('names the damage, and the hit points only when they changed', () => {
        const soaked = log(bearer({ currentHp: 4, tempHp: 20 }, [burn(6)]));

        expect(JSON.stringify(soaked?.log)).toContain('"damage":6');
        expect(soaked?.hpChanges).toEqual([]);

        expect(
            log(bearer({ currentHp: 10, tempHp: 5 }, [burn(6)]))?.hpChanges
        ).toEqual([
            {
                participantId: 'hero',
                participantName: 'hero',
                oldHp: 10,
                newHp: 9,
                change: 1,
            },
        ]);
    });
});
