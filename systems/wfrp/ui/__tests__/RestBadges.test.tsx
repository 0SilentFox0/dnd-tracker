// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { RestBadges } from '../RestBadges';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import type { CharacterSheet } from '@/types/characters/sheet';

enableRealIntl();

describe('RestBadges', () => {
    afterEach(cleanup);

    it('shows Fortune and Fate as separate pills', () => {
        render(
            <RestBadges
                sheet={
                    {
                        viewer: { isDM: false, isOwner: false },
                        systemSlot: {
                            key: 'wfrp',
                            data: {
                                fortune: 2,
                                fortuneMax: 4,
                                fate: 3,
                                fateLeft: 1,
                            },
                        },
                    } as unknown as CharacterSheet
                }
            />
        );

        expect(screen.getByText('Удача 2/4')).toBeInTheDocument();
        expect(screen.getByText('Доля 1')).toBeInTheDocument();
    });

    describe('pending queue pill', () => {
        const sheet = (viewer: { isDM: boolean; isOwner: boolean }, pending?: object) =>
            ({
                viewer,
                systemSlot: {
                    key: 'wfrp',
                    data: { fortune: 2, fortuneMax: 4, fate: 3, fateLeft: 1, pending },
                },
            }) as unknown as CharacterSheet;

        const queue = { corruption: 2, ailments: [{ kind: 'festering', op: 'inflict' }] };

        it.each([
            ['the DM', { isDM: true, isOwner: false }],
            ['the owner', { isDM: false, isOwner: true }],
        ])('is shown to %s', (_, viewer) => {
            render(<RestBadges sheet={sheet(viewer, queue)} />);

            expect(screen.getByText(/☠ \+2/)).toBeInTheDocument();
            expect(screen.getByText(/1 хвороба/)).toBeInTheDocument();
        });

        it('is hidden from an outside viewer', () => {
            render(<RestBadges sheet={sheet({ isDM: false, isOwner: false }, queue)} />);

            expect(screen.queryByText(/☠/)).toBeNull();
        });

        it('is absent without a queue', () => {
            render(<RestBadges sheet={sheet({ isDM: true, isOwner: true })} />);

            expect(screen.queryByText(/☠/)).toBeNull();
        });
    });
});
