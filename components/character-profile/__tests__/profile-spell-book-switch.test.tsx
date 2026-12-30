// @vitest-environment happy-dom
import { type ReactNode, useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ProfileSpellBook } from '@/components/character-profile/hero/ProfileSpellBook';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import type { BookSpell } from '@/types/content/spells';

vi.mock('@/components/character-profile/hero/UtilityCastButton', () => ({
    UtilityCastButton: () => {
        const [text, setText] = useState('');

        return (
            <input
                aria-label="question"
                value={text}
                onChange={(e) => setText(e.target.value)}
            />
        );
    },
}));

vi.mock('@/components/spells/book/SpellDetail', () => ({
    SpellDetail: () => null,
}));

vi.mock('@/components/spells/book/SpellBookPages', () => ({
    SpellBookPages: ({
        byLevel,
        pick,
        detail,
    }: {
        byLevel: Record<number, BookSpell[]>;
        pick: { onPick: (s: BookSpell) => void };
        detail: ReactNode;
    }) => (
        <>
            {byLevel[1].map((s) => (
                <button key={s.id} type="button" onClick={() => pick.onPick(s)}>
                    {s.name}
                </button>
            ))}
            {detail}
        </>
    ),
}));

const spell = (id: string, name: string): BookSpell => ({
    id,
    name,
    level: 1,
    executionMode: 'utility',
});

afterEach(cleanup);

describe('ProfileSpellBook: casting another spell', () => {
    it('does not carry what was chosen for the previous one', () => {
        mockMatchMedia(true);
        render(
            <ProfileSpellBook
                spells={[spell('a', 'Alarm'), spell('b', 'Augury')]}
                slots={[{ level: 1, count: 4 }]}
                open
                onOpenChange={() => {}}
            />
        );

        fireEvent.click(screen.getByText('Alarm'));
        fireEvent.change(screen.getByLabelText('question'), {
            target: { value: 'for Alarm' },
        });
        fireEvent.click(screen.getByText('Augury'));

        expect(
            (screen.getByLabelText('question') as HTMLInputElement).value
        ).toBe('');
    });
});
