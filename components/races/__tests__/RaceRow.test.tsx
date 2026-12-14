// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/hooks/skills', () => ({
    useSkills: () => ({ data: [{ id: 's1' }, { id: 's2' }] }),
    useMainSkills: () => ({ data: [] }),
}));

import { RaceRow } from '../RaceRow';

import { ContentAccessProvider } from '@/lib/hooks/common';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import type { Race } from '@/types/races';

enableRealIntl();

const race = (over: Partial<Race> = {}) =>
    ({
        id: 'r1',
        name: 'Elf',
        icon: null,
        availableSkills: [],
        disabledSkills: [],
        ...over,
    }) as unknown as Race;

describe('RaceRow', () => {
    afterEach(cleanup);

    it('shows type, passive description, skill count and modifier chips', () => {
        render(
            <RaceRow
                campaignId="c"
                race={race({
                    passiveAbility: {
                        creatureType: 'Humanoid',
                        description: 'Keen senses',
                        statModifiers: { dexterity: { bonus: true } },
                    },
                })}
                useSkillSummary={() => ({ treeSkillCount: 7 })}
            />
        );
        expect(screen.getByText('Humanoid')).toBeTruthy();
        expect(screen.getByText('Keen senses')).toBeTruthy();
        expect(screen.getByText('Скілів: 7')).toBeTruthy();
        expect(screen.getByText('DEX')).toBeTruthy();
    });

    it('links the edit button to the race editor and shows delete as a visible button', () => {
        render(<RaceRow campaignId="c" race={race()} />);
        expect(
            screen.getByRole('link', { name: 'Редагувати' })
        ).toHaveAttribute('href', '/campaigns/c/dm/races/r1');
        expect(screen.getByRole('button', { name: 'Видалити' })).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Більше дій' })).toBeNull();
    });

    it('offers Open and no menu for read-only viewers', () => {
        render(
            <ContentAccessProvider canEdit={false}>
                <RaceRow campaignId="c" race={race()} />
            </ContentAccessProvider>
        );
        expect(screen.getByRole('link', { name: 'Відкрити' })).toHaveAttribute(
            'href',
            '/campaigns/c/dm/races/r1'
        );
        expect(screen.queryByRole('link', { name: 'Редагувати' })).toBeNull();
        expect(screen.queryByRole('button')).toBeNull();
    });
});
