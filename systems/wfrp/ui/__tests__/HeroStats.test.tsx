// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { HeroStats } from '../HeroStats';

import { ProfileProvider } from '@/components/character-profile/ProfileContext';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import type { CharacterSheet } from '@/types/characters/sheet';

enableRealIntl();

const mount = (children?: ReactNode) =>
    render(
        <ProfileProvider
            campaignId="c"
            characterId="h"
            canEdit={false}
            sheet={
                {
                    hp: { total: 13, lines: [] },
                    systemSlot: {
                        key: 'wfrp',
                        data: {
                            wounds: { max: 10 },
                            move: { walkYd: 8, runYd: 16 },
                            fate: 3,
                            fateLeft: 1,
                            fortune: 2,
                            fortuneMax: 4,
                            sin: 0,
                        },
                    },
                } as unknown as CharacterSheet
            }
        >
            <HeroStats>{children}</HeroStats>
        </ProfileProvider>
    );

describe('HeroStats', () => {
    afterEach(cleanup);

    it('puts the tiles of a group at the end of the line', () => {
        const { container } = mount(<b>extra</b>);

        expect(container.querySelector('dl')?.lastElementChild?.textContent).toBe(
            'extra'
        );
    });

    it('shows Fate left/total and Fortune/max separately', () => {
        mount();

        expect(screen.getAllByText('1/3').length).toBeGreaterThan(0);
        expect(screen.getAllByText('2/4').length).toBeGreaterThan(0);
    });

    it('shows the Wounds of the bar, bonuses of talents included', () => {
        mount();

        expect(screen.getAllByText('13').length).toBeGreaterThan(0);
        expect(screen.queryByText('10')).toBeNull();
    });
});
