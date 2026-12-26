import { describe, expect, it } from 'vitest';

import { isEffectInSystem } from '@/lib/utils/abilities/registry/effects/ownership';
import { SYSTEM_EFFECT_OWNERSHIP } from '@/lib/utils/abilities/registry/effects/system-rows';
import { FlagSchema } from '@/lib/utils/abilities/schema/flags/flag';
import {
    actionTypeVocab,
    counterBlockFlags,
} from '@/lib/utils/battle/action-types';
import { moduleVocab } from '@/lib/utils/rules/systems/vocab';

const FLAGS = [
    { kind: 'flag', flag: 'noRetaliation' },
    { kind: 'flag', flag: 'unlimitedRetaliation' },
    { kind: 'flag', flag: 'extraRetaliations', count: 2 },
] as const;

describe('counter-strike vocabulary in core', () => {
    it.each(FLAGS)('$flag is valid and active without any module', (effect) => {
        expect(FlagSchema.parse(effect)).toEqual(effect);
        expect(
            isEffectInSystem(
                effect,
                { key: 'dnd5e', modules: [] },
                SYSTEM_EFFECT_OWNERSHIP
            )
        ).toBe(true);
    });

    it('the retaliation action type and its block flag do not come from a module', () => {
        expect(moduleVocab('actionTypes').map((e) => e.id)).not.toContain(
            'retaliation'
        );
        expect(actionTypeVocab().map((e) => e.id)).toContain('retaliation');
        expect(counterBlockFlags()).toContain('noRetaliation');
    });
});
