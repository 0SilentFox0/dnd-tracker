import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { withRulesPreset } from '@/lib/server/campaigns/lifecycle/rules-preset';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import type { PresetText } from '@/lib/utils/rules/presets/catalog';

const text: PresetText = (key) => key.slice(key.lastIndexOf('.') + 1);

describe('withRulesPreset', () => {
    it('writes the sections of the preset and keeps the module list', () => {
        const raw = initialRules({ key: 'dnd5e' });

        const next = withRulesPreset(raw as never, { id: 'threeActions', text });

        expect(next.system).toEqual(raw.system);
        expect(next.actionBudgets).toMatchObject({ mode: 'own' });
    });

    it('takes a preset over the parsed rules of a template', () => {
        const next = withRulesPreset(
            { system: { key: 'homm' } },
            { id: 'darkRoad', text }
        );

        expect(next.magicLayers).toMatchObject({ payment: 'health' });
    });

    it('refuses a preset the system lacks with 400', () => {
        expect(() =>
            withRulesPreset(
                { system: { key: 'wfrp' } },
                { id: 'threeActions', text }
            )
        ).toThrow(expect.objectContaining({ status: 400 }));
    });
});
