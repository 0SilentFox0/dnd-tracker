// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SpellDetail } from '@/components/spells/book/SpellBookPages';
import type { BookSpell } from '@/types/content/spells';

vi.mock('@/components/spells/preview/SpellBattlePreview', () => ({
    SpellBattlePreview: () => <p>preview</p>,
}));

afterEach(cleanup);

const spell = (executionMode?: 'native' | 'utility') =>
    ({
        id: 's1',
        name: 'Spell',
        level: 1,
        cost: 'action',
        dice: 0,
        targeting: { kind: 'self' },
        resolution: { kind: 'auto' },
        executionMode,
    }) as unknown as BookSpell;

describe('SpellDetail utility badge', () => {
    it('shows the out-of-combat pill for utility and no battle preview', () => {
        render(<SpellDetail spell={spell('utility')} />);

        expect(screen.getByText(/utility/)).toBeTruthy();
        expect(screen.queryByText('preview')).toBeNull();
    });

    it('shows no pill for native spells', () => {
        render(<SpellDetail spell={spell('native')} />);

        expect(screen.queryByText(/utility/)).toBeNull();
        expect(screen.getByText('preview')).toBeTruthy();
    });
});

describe('SpellDetail texts', () => {
    it('renders markdown and translates a known casting time', () => {
        render(
            <SpellDetail
                spell={{
                    ...spell('native'),
                    description: 'A **bold** word',
                    casting: { text: '1minute' },
                }}
            />
        );

        expect(screen.getByText('bold').tagName).toBe('STRONG');
        expect(screen.queryByText('1minute')).toBeNull();
    });
});
