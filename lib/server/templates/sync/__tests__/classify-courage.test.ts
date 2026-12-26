import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { emptyBundle } from '@/lib/server/templates/bundle';
import { classify } from '@/lib/server/templates/sync/classify';
import { baselineFromBundle } from '@/lib/server/templates/sync/hash';
import type { SyncContext } from '@/lib/server/templates/sync/types';

const OLD = { system: { key: 'homm', modules: ['morale'] } };

/** Rules items offered to a clone synced before the scale sections existed */
function offered(source: object, local: object) {
    const sourceBundle = { ...emptyBundle(), rules: source };

    const baseline = baselineFromBundle({ ...emptyBundle(), rules: OLD }, {});

    delete baseline.rules.scales;
    delete baseline.rules.customMechanics;

    const ctx = {
        campaignId: 'camp',
        source: { id: 's', name: 'S', kind: 'template', contentVersion: 0 },
        sourceBundle,
        target: {
            settings: emptyBundle().settings,
            rules: local,
            rows: [],
            profiles: { unitProfiles: new Map(), spellProfiles: new Map() },
        },
        baseline,
        ignored: { tables: {}, rules: {} },
        syncedAt: null,
    } as unknown as SyncContext;

    return classify(ctx)
        .filter((i) => i.scope === 'rules')
        .map((i) => i.key)
        .filter((k) => k === 'scales' || k === 'customMechanics');
}

describe('sync of a clone whose DM had removed morale', () => {
    const removed = { system: { key: 'homm', modules: [] } };

    it('does not offer the untouched standard scale and mechanics back', () => {
        expect(offered(OLD, removed)).toEqual([]);
    });

    it('offers a scale the source changed', () => {
        const source = { ...OLD, morale: { enabled: false, cap: 3 } };

        expect(offered(source, removed)).toContain('scales');
    });
});
