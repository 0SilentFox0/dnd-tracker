import { describe, expect, it } from 'vitest';

import { parse } from '@/lib/i18n/test/namespace-parser';
import { providedOnDemand } from '@/lib/i18n/test/route-namespaces';

const at = (name: string) => `lib/i18n/test/fixtures/on-demand/${name}.tsx`;

const provided = (ns: string, file: string) =>
    providedOnDemand([at('root')], ns, at(file));

describe('texts loaded on demand', () => {
    it('count only for code reached through the declaring import', () => {
        expect(provided('battle', 'lazy')).toBe(true);
        expect(provided('battle', 'inside')).toBe(true);
    });

    it('an undeclared namespace still fails', () => {
        expect(provided('battleDm', 'inside')).toBe(false);
        expect(provided('battle', 'plain')).toBe(false);
    });

    it('code also reached without the wrapper still fails', () => {
        expect(provided('battle', 'both')).toBe(false);
    });

    it('the rules editors declare theirs', () => {
        expect(
            parse('components/rules/editors.ts').onDemand.get(
                'components/rules/sections/ActionBudgetsSection.tsx'
            )
        ).toBe('actionBudgets');
        expect(
            parse(
                'components/rules/sections/ActionBudgetsSection.tsx'
            ).onDemand.get(
                'components/rules/action-budgets/ActionBudgetPreview.tsx'
            )
        ).toBe('battle');
    });

    it('one import may bring several namespaces', () => {
        expect(
            parse('components/rules/builder/RuleGroupPage.tsx').onDemand.get(
                'components/rules/lore/LorePanel.tsx'
            )
        ).toBe('ruleBook richPage scenario');
    });
});
