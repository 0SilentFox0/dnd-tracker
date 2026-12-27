// A base with no slot magic plays as it did before stage 3b
import { describe, it, vi } from 'vitest';

import { sameAsRecorded } from './parity';

import { D6POOL_RESOLVED } from '@/lib/__tests__/fixtures/d6pool/definition';
import { D6POOL_SERVER } from '@/lib/__tests__/fixtures/d6pool/server';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

vi.mock('@/lib/db', async () => ({ prisma: (await import('./db')).prisma }));

vi.mock('@/lib/utils/rules/systems/lookup', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ruleSystemOf: () => D6POOL_RESOLVED,
    ruleSystemByKey: () => D6POOL_RESOLVED,
    allConditionRestacks: () => [],
}));

vi.mock('@/lib/server/systems/lookup', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    systemServerOf: () => D6POOL_SERVER,
}));

describe('a d6pool base', () => {
    it('plays a hundred battles as recorded', async () => {
        await sameAsRecorded('d6pool', DEFAULT_RULES, 'srd-5.2');
    }, 60_000);
});
