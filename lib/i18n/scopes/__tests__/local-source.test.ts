import { describe, expect, it } from 'vitest';

import { localSource } from '../local-source';

import type { Namespace } from '@/lib/i18n/config';

describe('localSource', () => {
    it('loads a namespace', async () => {
        const messages = await localSource.load('uk', 'common');

        expect(messages).toHaveProperty('app.name');
    });

    it('throws for a missing namespace', async () => {
        await expect(
            localSource.load('uk', 'nope' as Namespace)
        ).rejects.toThrow();
    });
});
