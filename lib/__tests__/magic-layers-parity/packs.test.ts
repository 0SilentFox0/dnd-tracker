// Default rules of the three packs play as they did before stage 3b
import { describe, expect, it, vi } from 'vitest';

import { sameAsRecorded } from './parity';
import { packRules } from './world';

import '@/lib/test/install-systems';
import '@/lib/server/systems/registry';

vi.mock('@/lib/db', async () => ({ prisma: (await import('./db')).prisma }));

describe.each(['heroes-homm', 'srd-5.2', 'grim-d100'] as const)(
    'default rules of %s',
    (pack) => {
        it('plays a hundred battles as recorded', async () => {
            const total = await sameAsRecorded(pack, packRules(pack), pack);

            expect(total.casts).toBeGreaterThan(300);
        }, 60_000);
    }
);
