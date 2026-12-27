import { beforeEach, describe, expect, it, vi } from 'vitest';

import { clone, createFakeSyncDb } from './fake-sync-db';
import { visible as visibleItems } from './helpers';

import { applySourceChanges } from '@/lib/server/templates/sync/apply';
import { classify } from '@/lib/server/templates/sync/classify';
import { loadSyncContext } from '@/lib/server/templates/sync/context';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';

const SRC = 'src',
    TGT = 'tgt';

let f: ReturnType<typeof createFakeSyncDb>;

const campaign = (id: string) => f.campaigns.find((c) => c.id === id)!;

const rulesOf = (id: string) =>
    campaign(id).rules as Record<string, Record<string, unknown>>;

const visible = async () =>
    visibleItems(classify(await loadSyncContext(f.db, TGT)));

const applyAllVisible = async () =>
    applySourceChanges(f.db, TGT, {
        apply: (await visible()).map((i) => ({
            scope: i.scope,
            key: i.key,
            sourceHash: i.sourceHash,
            status: i.status,
        })),
        ignore: [],
    });

beforeEach(async () => {
    f = createFakeSyncDb();
    Object.assign(f.db, { $queryRaw: vi.fn() });
    Object.assign(f.db.character, {
        count: async () => f.store.get('character')!.length,
    });
    f.addCampaign({
        id: SRC,
        kind: 'template',
        rules: { system: { key: 'dnd5e' } },
    });
    await clone(f, SRC, TGT);

    campaign(SRC).rules = {
        system: { key: 'dnd5e' },
        magicLayers: { ...MAGIC_LAYERS_DEFAULTS, payment: 'mana' },
        criticals: { critOn: 19 },
    };
});

describe('template sync and the payment lock', () => {
    it('takes the rest, skips the section and keeps it pending', async () => {
        f.addRow('character', { id: 'hero', campaignId: TGT });

        const result = await applyAllVisible();

        expect(result.applied).toBe(1);
        expect(result.warnings).toHaveLength(1);
        expect(rulesOf(TGT).criticals.critOn).toBe(19);
        expect(rulesOf(TGT).magicLayers?.payment ?? 'system').toBe('system');
        expect((await visible()).map((i) => i.key)).toEqual(['magicLayers']);
    });

    it('takes the new payment without heroes', async () => {
        const result = await applyAllVisible();

        expect(result.warnings).toEqual([]);
        expect(rulesOf(TGT).magicLayers.payment).toBe('mana');
        expect(await visible()).toEqual([]);
    });
});
