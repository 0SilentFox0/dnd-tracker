import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

vi.mock('@/lib/utils/rules/scales/ready/switch', () => ({
    TAKEN_OVER: ['courage'],
}));

import '@/lib/test/install-systems';
import type { AnyContentResource } from '@/lib/server/content/define-resource';
import { planRow } from '@/lib/server/content/import/import-content/plan';
import { takenOver } from '@/lib/utils/rules/scales/ready/takeover';

const schema = z.object({ name: z.string(), extra: z.unknown() });

const ctx = {
    spec: {
        fields: [{ key: 'name', type: 'string' }],
        toBody: (record: object) => ({
            ...record,
            extra: { kind: takenOver()[0]!.names.change, delta: 1 },
        }),
    },
    resource: { schemas: { create: schema, update: schema } },
    mode: 'create',
    existing: { bySlug: new Map(), byName: new Map(), slugOf: new Map() },
    refs: new Map(),
    seen: new Set(),
    seenSlugs: new Set(),
    incomingSlugs: new Set(),
    claimed: new Set(),
} as unknown as Parameters<typeof planRow>[2] & {
    resource: AnyContentResource;
};

describe('a row written before the module was replaced', () => {
    it('is translated after its cells are parsed', () => {
        const row = planRow({ name: 'Old' }, 1, ctx);

        expect(row.body).toMatchObject({
            extra: {
                kind: 'changeScale',
                scale: 'courage',
                op: 'add',
                amount: 1,
            },
        });
    });
});
