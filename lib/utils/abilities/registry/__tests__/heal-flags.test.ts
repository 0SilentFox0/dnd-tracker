import { describe, expect, it } from 'vitest';

import { textOf } from '@/lib/i18n/test/text';
import { resolved, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { healFlagsOf } from '@/lib/utils/abilities/engine/core/heal-flags';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import type { Effect, StaticEffect } from '@/lib/utils/abilities/schema';
import {
    createMockParticipant,
    grantPassive,
} from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { applyHOTEffects } from '@/lib/utils/battle/turn/effects';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const flag = (name: 'healMaximize' | 'noHealing') =>
    ({ kind: 'flag', flag: name }) as StaticEffect;

const wounded = (...flags: StaticEffect[]): BattleParticipant => {
    const base = createMockParticipant();

    return grantPassive(
        {
            ...base,
            basicInfo: { ...base.basicInfo, id: 't', name: 't' },
            combatStats: { ...base.combatStats, currentHp: 1, maxHp: 100 },
        },
        flags
    );
};

function heal(target: BattleParticipant, amount: Effect & { kind: 'heal' }) {
    return applyEffect({
        participants: [target],
        ability: resolved({
            trigger: { event: 'turnStart' },
            effects: [amount],
        }),
        effectIndex: 0,
        ownerId: 't',
        effect: amount,
        targetIds: ['t'],
        event: { type: 'turnStart', actorId: 't' },
        ctx: { round: 1, rng: seq(0), rules: DEFAULT_RULES },
    });
}

const hpAfter = (r: ReturnType<typeof heal>) =>
    r.participants[0].combatStats.currentHp;

describe('healMaximize', () => {
    it('maximizes a dice string heal', () => {
        const r = heal(wounded(flag('healMaximize')), {
            kind: 'heal',
            amount: '2d8+3',
        });

        expect(hpAfter(r)).toBe(1 + 19);
    });

    it('maximizes dice inside a formula heal', () => {
        const r = heal(wounded(flag('healMaximize')), {
            kind: 'heal',
            amount: { formula: '2d8 + 3' },
        });

        expect(hpAfter(r)).toBe(1 + 19);
    });

    it('without the flag the dice are rolled', () => {
        const r = heal(wounded(), { kind: 'heal', amount: '2d8+3' });

        expect(hpAfter(r)).toBe(1 + 5);
    });
});

describe('noHealing', () => {
    it('skips the heal with a log line', () => {
        const r = heal(wounded(flag('noHealing')), { kind: 'heal', amount: 10 });

        expect(hpAfter(r)).toBe(1);
        expect(r.messages.map((m) => textOf(m)).join(' ')).toContain('t');
        expect(r.messages).toHaveLength(1);
    });

    it('does not block temporary hit points', () => {
        const target = wounded(flag('noHealing'));

        const r = applyEffect({
            participants: [target],
            ability: resolved({
                trigger: { event: 'turnStart' },
                effects: [{ kind: 'tempHp', amount: 7 }],
            }),
            effectIndex: 0,
            ownerId: 't',
            effect: { kind: 'tempHp', amount: 7 },
            targetIds: ['t'],
            event: { type: 'turnStart', actorId: 't' },
            ctx: { round: 1, rng: seq(0), rules: DEFAULT_RULES },
        });

        expect(r.participants[0].combatStats.tempHp).toBe(7);
    });

    it('skips heal over time but still raises temporary hp', () => {
        const withHot = (flags: StaticEffect[], temp: boolean) => {
            const p = wounded(...flags);

            p.battleData.activeEffects = [
                {
                    id: 'h',
                    name: 'h',
                    type: 'buff',
                    duration: 3,
                    appliedAt: { round: 1, timestamp: new Date(0) },
                    effects: [],
                    hotHeal: { healPerRound: 6, ...(temp && { temp: true }) },
                },
            ];

            return applyHOTEffects(p);
        };

        expect(withHot([], false).newHp).toBe(7);
        expect(withHot([flag('noHealing')], false).newHp).toBe(1);
        expect(withHot([flag('noHealing')], true).newTempHp).toBe(6);
    });

    it('healFlagsOf reports both flags and defaults to false', () => {
        expect(healFlagsOf([wounded()], 't')).toEqual({
            maximize: false,
            blocked: false,
        });
        expect(
            healFlagsOf([wounded(flag('healMaximize'), flag('noHealing'))], 't')
        ).toEqual({ maximize: true, blocked: true });
    });
});
