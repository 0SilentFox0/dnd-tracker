// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { withCorruptionStat } from '../withCorruption';

import { ProfileProvider } from '@/components/character-profile/ProfileContext';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { HeroStats } from '@/systems/wfrp/ui/HeroStats';
import type { CharacterSheet } from '@/types/characters/sheet';

enableRealIntl();

const Stats = withCorruptionStat(HeroStats);

const mount = (corruption?: object) =>
    render(
        <ProfileProvider
            campaignId="c"
            characterId="h"
            canEdit={false}
            sheet={
                {
                    hp: { total: 10, lines: [] },
                    systemSlot: {
                        key: 'wfrp',
                        data: {
                            wounds: { max: 10 },
                            move: { walkYd: 8, runYd: 16 },
                            fate: 3,
                            fortune: 2,
                            sin: 0,
                            corruption,
                        },
                    },
                } as unknown as CharacterSheet
            }
        >
            <Stats />
        </ProfileProvider>
    );

describe('the corruption tile of the hero stats', () => {
    afterEach(cleanup);

    it('closes the line with points/threshold', () => {
        const { container } = mount({ points: 3, threshold: 6, mutations: [] });

        expect(screen.getByLabelText('Порча').textContent).toContain('3/6');
        expect(
            container.querySelector('dl')?.lastElementChild
        ).toHaveAttribute('aria-label', 'Порча');
    });

    it('is absent without the corruption block', () => {
        mount();

        expect(screen.queryByLabelText('Порча')).toBeNull();
        expect(screen.getByLabelText('Доля').textContent).toContain('3/3');
    });
});
