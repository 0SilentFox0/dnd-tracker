// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ProfileSpellBook } from '../ProfileSpellBook';

import type { SpellBookPagesProps } from '@/components/spells/book/SpellBookPages';
import type { BookSpell } from '@/types/content/spells';

const bolt = { id: 'bolt', name: 'Bolt', level: 1 } as BookSpell;

vi.mock('@/components/spells/book/SpellBookPages', () => ({
    SpellBookPages: ({ pick, detail }: SpellBookPagesProps) => (
        <>
            <p data-testid="row">{pick.badgeOf?.(bolt)}</p>
            <div data-testid="detail">{detail}</div>
        </>
    ),
}));
vi.mock('@/components/spells/book/SpellDetail', () => ({
    SpellDetail: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));
vi.mock('../UtilityCastButton', () => ({ UtilityCastButton: () => null }));
vi.mock('@/components/ui/responsive-dialog', () => ({
    ResponsiveDialog: ({ children }: { children: ReactNode }) => (
        <>{children}</>
    ),
}));
vi.mock('@/lib/hooks/characters', () => ({
    useSpellBrowser: () => ({
        selected: bolt,
        byLevel: { 1: [bolt] },
        level: 1,
    }),
}));
vi.mock('@/lib/hooks/common', () => ({
    DESKTOP_QUERY: '',
    useMediaQuery: () => true,
}));

afterEach(cleanup);

describe('the price in the hero’s spell book', () => {
    it('stands on the row and in the detail', () => {
        render(
            <ProfileSpellBook
                spells={[bolt]}
                slots={[]}
                prices={{ bolt: 'Energy: 2' }}
                open
                onOpenChange={vi.fn()}
            />
        );

        expect(screen.getByTestId('row').textContent).toBe('Energy: 2');
        expect(screen.getByTestId('detail').textContent).toBe('Energy: 2');
    });
});
