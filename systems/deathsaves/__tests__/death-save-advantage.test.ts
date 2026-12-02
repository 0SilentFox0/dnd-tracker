import { describe, expect, it, vi } from 'vitest';

import { isEffectInSystem } from '@/lib/utils/abilities/registry/effects/ownership';
import { SYSTEM_EFFECT_OWNERSHIP } from '@/lib/utils/abilities/registry/effects/system-rows';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { grantPassive } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { rollDeathSave } from '@/systems/deathsaves/rules/roll';
import { startDying } from '@/systems/deathsaves/rules/start';
import { deathSavesOf } from '@/systems/deathsaves/rules/state';

const on: Ruleset = {
    ...DEFAULT_RULES,
    deathSaves: { ...DEFAULT_RULES.deathSaves, enabled: true },
};

const rollsOf = (...faces: number[]) => {
    const queue = [...faces];

    return vi.fn(() => ((queue.shift() ?? 1) - 1) / 20 + 0.001);
};

const dying = (advantage: boolean) => {
    const base = createMockParticipant();

    const p = startDying(
        {
            ...base,
            combatStats: { ...base.combatStats, currentHp: 0 },
        },
        on
    );

    return advantage
        ? grantPassive(p, [
              { kind: 'flag', flag: 'deathSaveAdvantage' },
          ] as StaticEffect[])
        : p;
};

describe('deathSaveAdvantage', () => {
    it('rolls twice and keeps the higher die', () => {
        const rng = rollsOf(4, 17);

        const { participant } = rollDeathSave(dying(true), rng);

        expect(rng).toHaveBeenCalledTimes(2);
        expect(deathSavesOf(participant)).toMatchObject({
            successes: 1,
            failures: 0,
        });
    });

    it('a low pair still fails', () => {
        const { participant } = rollDeathSave(dying(true), rollsOf(4, 7));

        expect(deathSavesOf(participant)).toMatchObject({ failures: 1 });
    });

    it('rolls once without the flag', () => {
        const rng = rollsOf(4, 17);

        const { participant } = rollDeathSave(dying(false), rng);

        expect(rng).toHaveBeenCalledTimes(1);
        expect(deathSavesOf(participant)).toMatchObject({ failures: 1 });
    });

    it('belongs to the deathsaves module only', () => {
        const flag = { kind: 'flag', flag: 'deathSaveAdvantage' };

        expect(SYSTEM_EFFECT_OWNERSHIP.flags.deathSaveAdvantage).toBe(
            'deathsaves'
        );
        expect(
            isEffectInSystem(flag, { key: 'wfrp' }, SYSTEM_EFFECT_OWNERSHIP)
        ).toBe(false);
        expect(
            isEffectInSystem(
                flag,
                { key: 'd20', modules: ['deathsaves'] },
                SYSTEM_EFFECT_OWNERSHIP
            )
        ).toBe(true);
    });
});
