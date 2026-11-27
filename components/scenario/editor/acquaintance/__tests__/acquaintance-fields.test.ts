import { describe, expect, it } from 'vitest';

import {
    type Fields,
    payload,
} from '@/components/scenario/editor/acquaintance/acquaintance-fields';

const fields = (over: Partial<Fields> = {}): Fields => ({
    kind: 'micro',
    characterId: '',
    name: ' Ярема ',
    description: 'x',
    avatarUrl: '',
    dmNote: '  plot  ',
    ...over,
});

describe('acquaintance payload dmNote', () => {
    it('sends the trimmed note for both kinds', () => {
        expect(payload(fields()).dmNote).toBe('plot');
        expect(
            payload(fields({ kind: 'character', characterId: 'h1' })).dmNote
        ).toBe('plot');
    });

    it('sends null for an empty note', () => {
        expect(payload(fields({ dmNote: ' ' })).dmNote).toBeNull();
    });
});
