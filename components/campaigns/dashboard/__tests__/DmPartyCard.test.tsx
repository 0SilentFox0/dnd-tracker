// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { DmPartyCard } from '@/components/campaigns/dashboard/DmPartyCard';
import { textRef } from '@/lib/i18n/translate/text-ref';

afterEach(cleanup);

const hero = {
    id: 'h1',
    name: 'Mira',
    level: 3,
    race: 'Elf',
    class: 'Rogue',
    avatar: null,
    armorClass: 14,
    speed: 30,
    figures: [],
};

const wounded = {
    ...hero,
    level: null,
    armorClass: null,
    speed: null,
    figures: [
        { label: textRef('gameTerms.stats.wounds'), value: 14 },
        { label: textRef('gameTerms.stats.move'), value: 4 },
    ],
};

describe('DmPartyCard', () => {
    it('shows the new-character tile when the party is empty', () => {
        render(<DmPartyCard campaignId="c1" party={[]} />);

        expect(screen.getByText('dashboard.party.empty')).toBeTruthy();
        expect(
            screen
                .getByRole('link', { name: 'dashboard.party.new' })
                .getAttribute('href')
        ).toBe('/campaigns/c1/dm/characters/new');
    });

    it('keeps the new-character tile last after the heroes', () => {
        render(<DmPartyCard campaignId="c1" party={[hero]} />);

        const links = screen.getAllByRole('link');

        expect(links.at(-1)?.getAttribute('href')).toBe(
            '/campaigns/c1/dm/characters/new'
        );
        expect(
            links.some(
                (link) =>
                    link.getAttribute('href') ===
                    '/campaigns/c1/dm/characters/h1'
            )
        ).toBe(true);
    });

    it('shows level, AC and speed of a hero whose system has them', () => {
        render(<DmPartyCard campaignId="c1" party={[hero]} />);

        expect(
            screen.getByText(
                'dashboard.party.summary {"count":1,"averageLevel":3}'
            )
        ).toBeTruthy();
        expect(screen.getByText('3')).toBeTruthy();
        expect(
            screen.getByText('dashboard.hero.armorClass {"value":14}')
        ).toBeTruthy();
        expect(
            screen.getByText('dashboard.hero.speed {"value":30}')
        ).toBeTruthy();
    });

    it('shows the figures of a system without levels and armour class instead', () => {
        const { container } = render(
            <DmPartyCard campaignId="c1" party={[wounded]} />
        );

        expect(
            screen.getByText('dashboard.party.count {"count":1}')
        ).toBeTruthy();
        expect(screen.getByText('gameTerms.stats.wounds 14')).toBeTruthy();
        expect(screen.getByText('gameTerms.stats.move 4')).toBeTruthy();
        expect(container.textContent).not.toMatch(
            /averageLevel|armorClass|hero\.speed|null/
        );
    });
});
