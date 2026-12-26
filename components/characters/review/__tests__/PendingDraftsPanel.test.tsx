// @vitest-environment happy-dom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const drafts = vi.hoisted(() => vi.fn());

vi.mock('@/lib/hooks/characters', () => ({
    useCharacters: () => {
        const data = drafts();

        return data instanceof Error
            ? { isError: true, error: data, refetch: vi.fn() }
            : { data };
    },
}));
vi.mock('@/components/character-profile/hero/HeroPortrait', () => ({
    HeroPortrait: () => null,
}));

import { PendingDraftsPanel } from '@/components/characters/review/PendingDraftsPanel';

const draft = (over: object) => ({
    id: 'd1',
    name: 'Ira',
    race: 'Elf',
    class: '',
    avatar: null,
    ...over,
});

const show = (over: object) => {
    drafts.mockReturnValue([draft(over)]);
    render(<PendingDraftsPanel campaignId="c" />);
};

describe('PendingDraftsPanel hero line', () => {
    afterEach(cleanup);

    it('a failed load is said, not shown as no drafts', () => {
        drafts.mockReturnValue(new Error('boom'));
        render(<PendingDraftsPanel campaignId="c" />);
        expect(screen.getByRole('alert')).toBeTruthy();
    });

    it('shows the race and the class', () => {
        show({ class: 'Bard' });
        expect(screen.getByText('Elf · Bard')).toBeTruthy();
    });

    it('shows the role a system names instead of the class', () => {
        show({ role: { name: 'Wizard', level: 1 } });
        expect(screen.getByText('Elf · Wizard 1')).toBeTruthy();
    });

    it('leaves no dangling dot without a class or a role', () => {
        show({});
        expect(screen.getByText('Elf')).toBeTruthy();
    });
});
