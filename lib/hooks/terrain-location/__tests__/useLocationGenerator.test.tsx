// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useLocationGenerator } from '../useLocationGenerator';

import { FakeTerrainWorker, stubTerrainWorker } from '@/lib/workers/__tests__/fake-terrain-worker';

const req = { seed: 5, size: { w: 256, h: 180 }, style: 'color' as const };

describe('useLocationGenerator', () => {
    afterEach(() => {
        FakeTerrainWorker.last?.crash();
        vi.unstubAllGlobals();
    });

    it('sends the worker the translated names of the kind and gives back a named settlement', async () => {
        stubTerrainWorker(vi.stubGlobal);

        const { result } = renderHook(() => useLocationGenerator());

        const made = result.current({ ...req, extra: { kind: 'capital', size: 'small' } });

        const worker = FakeTerrainWorker.last;

        const { job } = worker.inbox[0];

        if (job.kind !== 'settlement') throw new Error(job.kind);

        expect(job.params).toMatchObject({ kind: 'capital', size: 'small', wall: true });
        expect(job.names.prefix).toHaveLength(14);
        expect(job.names.suffix).toHaveLength(5);
        expect(job.names.suffix[2]).toContain('names.suffix.city.2');
        expect(job.names.subtitle).toContain('subtitle.capital');

        await worker.answer();

        const { settlement } = (await made).scene;

        expect(settlement?.subtitle).toBe(job.names.subtitle);
        expect(job.names.prefix.some((prefix) => settlement?.name.startsWith(prefix))).toBe(true);
    });
});
