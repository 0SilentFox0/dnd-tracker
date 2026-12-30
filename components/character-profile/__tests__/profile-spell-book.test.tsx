// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ProfileSpellBook } from '@/components/character-profile/hero/ProfileSpellBook';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import type { BookSpell } from '@/types/content/spells';

const spells: BookSpell[] = [
    {
        id: 'm',
        name: 'Мітка мисливця',
        level: 1,
        dice: 1,
        targeting: { kind: 'enemy' },
    },
    {
        id: 'c',
        name: 'Туманна хмара',
        level: 1,
        dice: 0,
        targeting: { kind: 'allEnemies' },
    },
];

function Harness() {
    const [open, setOpen] = useState(true);

    return (
        <ProfileSpellBook
            spells={spells}
            slots={[{ level: 1, count: 4 }]}
            open={open}
            onOpenChange={setOpen}
        />
    );
}

afterEach(cleanup);

describe('ProfileSpellBook', () => {
    it('відкривається на першому колі зі слотами, показує деталь без дій бою', () => {
        mockMatchMedia(true);
        render(<Harness />);

        expect(
            screen.getByRole('button', {
                name: /spells.book.bookmark.*spellLevels\.1\b.*"slots":4/,
            })
        ).toBeTruthy();
        fireEvent.click(screen.getByText('Мітка мисливця'));
        expect(screen.getByText('spells.book.cost')).toBeTruthy();
        expect(
            screen.queryByRole('button', { name: /Обрати цілі/ })
        ).toBeNull();
    });

    it('пергамент сам задає темне чорнило, не покладаючись на колір шторки', () => {
        mockMatchMedia(true);
        render(<Harness />);

        // the ink comes with the page itself (book.css)
        expect(document.querySelector('.hud-book')?.className).toContain(
            'book-page'
        );
    });
});
