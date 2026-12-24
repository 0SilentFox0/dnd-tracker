import { beforeAll, describe, expect, it } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';
import { compositionOrder } from '@/lib/utils/rules/systems/compose';
import type { SystemMeta } from '@/lib/utils/rules/systems/meta';
import { WFRP_GROUPS } from '@/systems/wfrp/rules/groups';

fakeModule('@/lib/db', () => ({ prisma: {} }));

const EDGES: Record<string, Pick<SystemMeta, 'requires' | 'after'>> = {
    careers: {},
    corruption: {},
    creation: { requires: ['careers'] },
    downtime: { requires: ['careers'] },
    magic: { requires: ['careers'], after: ['psychology'] },
    psychology: {},
};

const metas: SystemMeta[] = Object.entries(EDGES).map(([module, edges]) => ({
    module,
    kind: 'addon',
    keys: [],
    i18n: {},
    ...edges,
}));

const idsOf = (groups: readonly { id: string }[]) => groups.map((g) => g.id);

describe('order of the wfrp groups', () => {
    let server: readonly { id: string }[];

    let ui: readonly { id: string }[];

    beforeAll(async () => {
        server = (await import('@/systems/wfrp/server/groups'))
            .WFRP_SERVER_GROUPS;
        ui = (await import('@/systems/wfrp/ui/groups')).WFRP_UI_GROUPS;
    }, 30_000);

    it('is the one the composition gives them as modules', () => {
        expect(idsOf(WFRP_GROUPS)).toEqual(
            compositionOrder('wfrp', Object.keys(EDGES), metas)
        );
    });

    it('is the same on the server and in the UI', () => {
        expect(idsOf(server)).toEqual(idsOf(WFRP_GROUPS));
        expect(idsOf(ui)).toEqual(idsOf(WFRP_GROUPS));
    });
});
