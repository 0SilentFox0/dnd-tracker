// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { HeroStats } from '../HeroStats';

import { ProfileProvider } from '@/components/character-profile/ProfileContext';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import type { CharacterSheet } from '@/types/characters';

enableRealIntl();

const mount = (corruption?: {
    points: number;
    threshold: number;
    mutations: [];
}) =>
    render(
        <ProfileProvider
            campaignId="c"
            characterId="h"
            canEdit={false}
            sheet={
                {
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
                            ...(corruption && { corruption }),
                        },
                    },
                } as unknown as CharacterSheet
            }
        >
            <HeroStats />
        </ProfileProvider>
    );

describe('HeroStats', () => {
    afterEach(cleanup);

    it('shows a corruption chip points/threshold', () => {
        mount({ points: 3, threshold: 6, mutations: [] });

        expect(screen.getAllByText('3/6').length).toBeGreaterThan(0);
    });

    it('omits the chip without corruption', () => {
        mount();

        expect(screen.queryByText('3/6')).toBeNull();
    });

    it('shows Fate left/total and Fortune/max separately', () => {
        mount();

        expect(screen.getAllByText('1/3').length).toBeGreaterThan(0);
        expect(screen.getAllByText('2/4').length).toBeGreaterThan(0);
    });
});
