import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import { characterKeys } from '../keys';

describe('characterKeys.sheetSummary', () => {
    it('differs from the full sheet key but is hit by prefix invalidation of it', async () => {
        const full = characterKeys.sheet('c', 'h');

        const summary = characterKeys.sheetSummary('c', 'h');

        expect(summary).not.toEqual(full);

        const client = new QueryClient();

        client.setQueryData(full, { v: 1 });
        client.setQueryData(summary, { v: 2 });

        await client.invalidateQueries({ queryKey: full });

        expect(client.getQueryState(summary)?.isInvalidated).toBe(true);
        expect(client.getQueryState(full)?.isInvalidated).toBe(true);

        client.setQueryData(summary, { v: 3 });

        await client.invalidateQueries({ queryKey: characterKeys.sheet('c') });

        expect(client.getQueryState(summary)?.isInvalidated).toBe(true);
    });
});
