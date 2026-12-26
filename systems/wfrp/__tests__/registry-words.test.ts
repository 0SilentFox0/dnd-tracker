import { describe, expect, it } from 'vitest';

import enOwn from '@/messages/en/wfrpRegistry.json';
import ukOwn from '@/messages/uk/wfrpRegistry.json';

describe('wfrp names of the editor stats', () => {
    it.each([
        ['uk', ukOwn],
        ['en', enOwn],
    ])('replaces AC and HP (%s)', (_locale, own) => {
        const stats = own.stats as Record<string, string>;

        expect(stats.armor).toBeDefined();
        expect(stats.maxHp).toBeDefined();
        expect(`${stats.armor} ${stats.maxHp}`).not.toMatch(/\b(AC|HP)\b/);
    });
});
