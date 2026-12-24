import { beforeAll, describe, expect, it } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';
import { parseRules } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import { RULE_SYSTEM_KEYS } from '@/lib/utils/rules/systems/meta';

fakeModule('@/lib/db', () => ({ prisma: {} }));

let systemServerOf: typeof import('@/lib/server/systems/registry').systemServerOf;

beforeAll(async () => {
    systemServerOf = (await import('@/lib/server/systems/registry'))
        .systemServerOf;
}, 30_000);

describe('SystemServer.drafts', () => {
    it.each([...RULE_SYSTEM_KEYS])(
        '%s: players can draft a hero; the whole form is prefilled exactly when there is no creation flow',
        (key) => {
            const rules = parseRules({ system: { key } });

            const { drafts } = systemServerOf(rules);

            expect(drafts).toBeDefined();
            expect(!!drafts?.editInitial).toBe(!ruleSystemOf(rules).creation);
        }
    );

    it('a ready hero is offered by d20 and not by wfrp', () => {
        const generates = (key: string) =>
            !!systemServerOf(parseRules({ system: { key } })).drafts?.generates;

        expect(generates('dnd5e')).toBe(true);
        expect(generates('homm')).toBe(true);
        expect(generates('wfrp')).toBe(false);
    });
});
