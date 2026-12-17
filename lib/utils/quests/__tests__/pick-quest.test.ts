import { describe, expect, it } from 'vitest';

import { pickQuest } from '@/lib/utils/quests/pick-quest';

const q = (id: string, tracked = false) => ({ id, tracked });

describe('pickQuest', () => {
    const list = [q('a'), q('b', true), q('c')];

    it('prefers the explicit selection', () => {
        expect(pickQuest(list, 'c')?.id).toBe('c');
    });

    it('falls back to the first tracked quest', () => {
        expect(pickQuest(list, null)?.id).toBe('b');
        expect(pickQuest(list, 'missing')?.id).toBe('b');
    });

    it('falls back to the first quest, or undefined when empty', () => {
        expect(pickQuest([q('a'), q('b')], null)?.id).toBe('a');
        expect(pickQuest([], null)).toBeUndefined();
    });
});
