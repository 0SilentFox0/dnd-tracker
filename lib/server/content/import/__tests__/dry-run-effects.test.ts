import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const rules = vi.hoisted(() => ({ key: 'wfrp' }));

vi.mock('@/lib/server/campaigns/rules/rules', () => ({
    loadRules: async () => ({ system: { key: rules.key } }),
}));

import { API_ERRORS } from '@/lib/constants/api-errors';
import type { AnyContentResource } from '@/lib/server/content/define-resource';
import { checkPlan } from '@/lib/server/content/import/import-content/apply';
import { spellsResource } from '@/lib/server/content/resources/spells';
import { assertCampaignEffects } from '@/lib/server/content/traits-guard';
import type { Actor } from '@/lib/utils/api/access/actor';

const deps = { checkEffects: assertCampaignEffects };

const actor = (): Actor => ({ campaignId: 'c1' }) as unknown as Actor;

const withSave = [
    { effects: [], save: { ability: 'wisdom', dc: 13 } },
] as const;

const plan = (body: object, op: 'create' | 'update' = 'create') => ({
    row: 1,
    status: 'pending' as const,
    op,
    ...(op === 'update' && { existingId: 'r1' }),
    body,
    issues: [],
});

const resource = (stored: object = {}) =>
    ({ find: async () => stored }) as unknown as AnyContentResource;

describe('the dry run of an import', () => {
    it('refuses what the write would refuse, with the reason', async () => {
        rules.key = 'wfrp';

        const r = await checkPlan(
            resource(),
            actor(),
            plan({ abilities: withSave }),
            deps
        );

        expect(r.status).toBe('error');
        expect(r.issues.map((i) => i.message)).toEqual([
            API_ERRORS.SAVES_UNSUPPORTED,
        ]);
    });

    it('takes it in rules that have it', async () => {
        rules.key = 'dnd5e';

        const r = await checkPlan(
            resource(),
            actor(),
            plan({ abilities: withSave }),
            deps
        );

        expect(r.status).toBe('created');
    });

    it('keeps what the updated row already carries', async () => {
        rules.key = 'wfrp';

        const r = await checkPlan(
            resource({ abilities: withSave }),
            actor(),
            plan({ abilities: withSave }, 'update'),
            deps
        );

        expect(r.status).toBe('updated');
    });

    it('reads the effects of a spell', async () => {
        rules.key = 'wfrp';

        const r = await checkPlan(
            spellsResource as unknown as AnyContentResource,
            actor(),
            plan({
                spellEffects: [{ kind: 'restoreSpellSlot', count: 1 }],
            }),
            deps
        );

        expect(r.issues.map((i) => i.message)).toEqual([
            API_ERRORS.SLOTS_UNSUPPORTED,
        ]);
    });
});
