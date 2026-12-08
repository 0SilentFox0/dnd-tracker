import { describe, expect, it } from 'vitest';

import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { wfrpTestBonus } from '@/systems/wfrp/rules/percentile/test-bonus';

const hero = () => {
    const p = makeParticipant({ id: 'h' });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            resolvedAbilities: [
                resolved({
                    id: 'a',
                    trigger: { event: 'passive' },
                    effects: [
                        {
                            kind: 'wfrpTestMod',
                            test: 'language',
                            advantage: 'advantage',
                            exceptSpec: ['magick'],
                        },
                    ],
                } as never),
            ],
        },
    };
};

describe('wfrpTestMod exceptSpec', () => {
    const ref = (spec: string) => ({
        skill: 'language',
        spec,
        characteristic: 'int' as const,
    });

    it('gives Advantage on a language but not on the excluded specialisation', () => {
        expect(
            wfrpTestBonus([hero()], 'h', ref('reikspiel')).modes.advantage
        ).toBe(1);
        expect(
            wfrpTestBonus([hero()], 'h', ref('magick')).modes.advantage
        ).toBe(0);
    });
});
