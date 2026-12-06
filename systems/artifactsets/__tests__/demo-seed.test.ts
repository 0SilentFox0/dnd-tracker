import { describe, expect, it, vi } from 'vitest';

import { demoIds } from '@/data/example-demo-content';
import { AbilitiesSchema } from '@/lib/utils/abilities/schema/ability';
import { artifactSetsDemoSeed } from '@/systems/artifactsets/server/demo-seed';

describe('artifact sets demo seed', () => {
    const ids = demoIds('c1');

    const tx = {
        artifact: { deleteMany: vi.fn(), createMany: vi.fn() },
        artifactSet: { deleteMany: vi.fn(), create: vi.fn() },
    };

    it('writes one set and five artifacts with valid abilities', async () => {
        await artifactSetsDemoSeed.seed(tx as never, { campaignId: 'c1', ids });

        const set = tx.artifactSet.create.mock.calls[0][0].data;

        const artifacts = tx.artifact.createMany.mock.calls[0][0].data;

        expect(artifacts).toHaveLength(5);
        expect(AbilitiesSchema.safeParse(set.abilities).success).toBe(true);
        expect(
            artifacts.every(
                (a: { campaignId: string; abilities: unknown }) =>
                    a.campaignId === 'c1' &&
                    AbilitiesSchema.safeParse(a.abilities).success
            )
        ).toBe(true);
    });

    it('resets by campaign', async () => {
        await artifactSetsDemoSeed.reset(tx as never, {
            campaignId: 'c1',
            ids,
        });

        expect(tx.artifact.deleteMany).toHaveBeenCalledWith({
            where: { campaignId: 'c1' },
        });
    });
});
