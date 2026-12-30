// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useSpellPages } from '@/lib/hooks/spells/useSpellPages';
import type { SpellSchoolGroup } from '@/lib/utils/spells/book-pages';

const groups = [
    {
        name: 'Evocation',
        spells: Array.from({ length: 10 }, (_, i) => ({
            id: `s${i}`,
            name: `Spell ${i}`,
            level: 1,
        })),
    },
] as unknown as SpellSchoolGroup[];

const room = { height: 600, width: 500 };

describe('useSpellPages', () => {
    it('first opens at the page of the picked spell, later levels at page one', () => {
        const { result, rerender } = renderHook(
            (resetKey: string) =>
                useSpellPages(groups, {
                    room,
                    wide: true,
                    resetKey,
                    openAt: 's9',
                }),
            { initialProps: '1' }
        );

        expect(result.current.rows.some((r) => r.kind === 'spell' && r.spell.id === 's9')).toBe(true);
        expect(result.current.page).toBeGreaterThan(0);

        act(() => result.current.setPage(0));
        expect(result.current.page).toBe(0);

        rerender('2');
        expect(result.current.page).toBe(0);
    });
});
