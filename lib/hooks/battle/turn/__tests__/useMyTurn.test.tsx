// @vitest-environment happy-dom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import {
    fakeScene,
    type FakeSceneOptions,
} from '@/lib/hooks/battle/__tests__/fake-scene';
import { useMyTurn } from '@/lib/hooks/battle/turn/useMyTurn';
import type { SpellGrant } from '@/types/battle';

vi.mock('@/lib/hooks/spells', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useSpellsByIds: (_campaignId: string, ids: string[]) => ({
        data: ids.map((id) => ({ id, name: id, level: 1, cost: 'action' })),
    }),
}));

const hasMagic = (over: FakeSceneOptions, grants?: SpellGrant[]) => {
    const { me, wrapper } = fakeScene({ knownSpells: ['bolt'], ...over });

    const hero = {
        ...me,
        spellcasting: { ...me.spellcasting, ...(grants && { grants }) },
    };

    return renderHook(() => useMyTurn(hero, false), { wrapper }).result.current
        .hasMagic;
};

describe('useMyTurn: magic of a hero with a level 1 spell', () => {
    afterEach(cleanup);

    it('a system without a cast resource asks for no slot', () => {
        expect(hasMagic({ system: 'wfrp', slots: {} })).toBe(true);
    });

    it('a slot system needs one left', () => {
        const slots = (current: number) => ({ '1': { max: 2, current } });

        expect(hasMagic({ system: 'dnd5e', slots: slots(1) })).toBe(true);
        expect(hasMagic({ system: 'dnd5e', slots: slots(0) })).toBe(false);
        expect(hasMagic({ system: 'dnd5e', slots: {} })).toBe(false);
    });

    it('a creature without slots casts what its abilities give', () => {
        const bare = { system: 'dnd5e', slots: {} };

        expect(hasMagic(bare, [{ spellId: 'bolt' }])).toBe(true);
        expect(
            hasMagic(bare, [{ spellId: 'bolt', legendaryOnly: true }])
        ).toBe(false);
    });

    it('no known spell, no magic', () => {
        expect(hasMagic({ system: 'wfrp', knownSpells: [] })).toBe(false);
    });
});
