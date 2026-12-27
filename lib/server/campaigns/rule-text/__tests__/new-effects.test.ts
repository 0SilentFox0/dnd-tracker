import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { LOCALES, NAMESPACES } from '@/lib/i18n/config';
import { loadMessages } from '@/lib/i18n/scopes/messages';
import { runtimeTranslator } from '@/lib/i18n/translate/runtime-translator';
import { describeMechanic } from '@/lib/server/campaigns/rule-text';
import { mechanic, packOf, rulesWith } from '@/lib/utils/rules/share/__tests__/kit';
import { planImport } from '@/lib/utils/rules/share/plan';

const freeStrike = mechanic('strike', [], {
    ability: {
        id: 'strike',
        name: 'Mechanic strike',
        trigger: { event: 'opportunity', on: 'leaveReach' },
        effects: [{ kind: 'freeStrike', usesReaction: true }],
    },
});

const mana = mechanic('mana', [
    { kind: 'changeMana', op: 'add', amount: 2, target: 'self' },
]);

const RAW = /abilityRegistry\.|abilityText\.|summary\.|gameTerms\.|[{}]|undefined/;

describe.each([
    ['freeStrike on opportunity', freeStrike],
    ['changeMana', mana],
])('%s', (_name, one) => {
    const rules = rulesWith({ mechanics: [one] });

    it.each(LOCALES)('describes itself in %s', async (locale) => {
        // the setup mocks `getTranslator`
        const t = runtimeTranslator({
            locale,
            messages: await loadMessages(locale, NAMESPACES),
        });

        const { lines } = describeMechanic(t, one, rules);

        expect(lines.length).toBeGreaterThan(1);

        for (const line of lines) expect(line).not.toMatch(RAW);
    });

    it('goes through a file without losing a field', () => {
        const plan = planImport(packOf(rules), rulesWith(), new Map(), {});

        expect(plan.patch?.customMechanics?.list).toEqual([
            { ...one, enabled: false },
        ]);
        expect(plan.entries.flatMap((e) => e.warnings ?? [])).toEqual([]);
    });
});
