import { describe, expect, it } from 'vitest';

import {
    makeEffect,
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { hasCondition } from '@/lib/utils/battle/conditions/query';
import {
    endedGrants,
    withGrantExpiry,
} from '@/lib/utils/battle/pipeline/grant-expiry';
import type { MutationResult } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { stripConcentration } from '@/systems/d20/rules/concentration/sustain';
import type { ResolvedAbility } from '@/types/abilities';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const hasteEnd: ResolvedAbility = {
    ...resolved(
        {
            trigger: { event: 'effectExpired' },
            effects: [
                {
                    kind: 'applyCondition',
                    condition: 'incapacitated',
                    duration: { rounds: 1 },
                },
            ],
        },
        { type: 'effect', id: 'haste#0@c', name: 'Haste' }
    ),
    key: 'grant:haste#0:g',
};

const passive: ResolvedAbility = {
    ...resolved(
        { trigger: { event: 'turnEnd' }, effects: [] },
        { type: 'effect', id: 'x#0@c', name: 'X' }
    ),
    key: 'grant:x#0:g',
};

const holder = (
    abilities: ResolvedAbility[],
    id = 'h',
    extra: Partial<ActiveEffect> = {}
): BattleParticipant => {
    const p = makeParticipant({ id });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: [
                makeEffect('fx', {
                    granted: { abilities, casterId: 'c' },
                    ...extra,
                }),
            ],
        },
    };
};

const without = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, activeEffects: [] },
});

const result = (participants: BattleParticipant[]): MutationResult => ({
    participants,
    pending: [],
    events: [],
});

const ctx = { round: 2, rules: DEFAULT_RULES, rng: seq(0) };

describe('endedGrants', () => {
    it('lists granted effects missing after, skipping missing holders', () => {
        const before = [holder([hasteEnd])];

        expect(endedGrants(before, [without(before[0] as BattleParticipant)])).toHaveLength(1);
        expect(endedGrants(before, [])).toEqual([]);
        expect(endedGrants(before, before)).toEqual([]);
    });
});

describe('endedGrants with two casters', () => {
    it('skips an ended grant while another live effect carries the same ability', () => {
        const a = holder([hasteEnd]);

        const second = makeEffect('fx2', {
            granted: { abilities: [hasteEnd], casterId: 'd' },
        });

        const before = {
            ...a,
            battleData: {
                ...a.battleData,
                activeEffects: [...a.battleData.activeEffects, second],
            },
        };

        const after = {
            ...before,
            battleData: {
                ...before.battleData,
                activeEffects: [second],
            },
        };

        expect(endedGrants([before], [after])).toEqual([]);
    });
});

describe('withGrantExpiry', () => {
    it('fires effectExpired abilities when the effect expires naturally', () => {
        const before = [holder([hasteEnd])];

        const out = withGrantExpiry(before, result([without(before[0] as BattleParticipant)]), ctx);

        expect(hasCondition(out.participants[0] as BattleParticipant, 'incapacitated')).toBe(true);
        expect(out.events).toHaveLength(1);
    });

    it('fires when concentration drops', () => {
        const c = holder([hasteEnd], 'c', {
            concentration: { castId: 'k', spellName: 'Haste' },
        } as Partial<ActiveEffect>);

        const stripped = stripConcentration([c], 'c');

        const out = withGrantExpiry(
            [c],
            result(stripped?.participants ?? [c]),
            ctx
        );

        expect(hasCondition(out.participants[0] as BattleParticipant, 'incapacitated')).toBe(true);
    });

    it('does nothing on skip (rollback)', () => {
        const before = [holder([hasteEnd])];

        const res = result([without(before[0] as BattleParticipant)]);

        expect(withGrantExpiry(before, res, { ...ctx, skip: true })).toBe(res);
    });

    it('does nothing when the holder is gone', () => {
        const before = [holder([hasteEnd])];

        const res = result([]);

        expect(withGrantExpiry(before, res, ctx)).toBe(res);
    });

    it('returns the same result when no ability listens for expiry', () => {
        const before = [holder([passive])];

        const res = result([without(before[0] as BattleParticipant)]);

        expect(withGrantExpiry(before, res, ctx)).toBe(res);
    });

    it('does nothing while the grant is still present', () => {
        const before = [holder([hasteEnd])];

        const res = result(before);

        expect(withGrantExpiry(before, res, ctx)).toBe(res);
    });
});
