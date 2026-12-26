// @vitest-environment happy-dom
import { NextIntlClientProvider } from 'next-intl';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LocationTab } from '../context/LocationTab';

import type { ScenarioPlay } from '@/lib/hooks/scenario';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import scenarioDesk from '@/messages/uk/scenarioDesk.json';
import type { ScenarioPage } from '@/types/campaign/scenario';

enableRealIntl();

vi.mock('@/components/scenario/play/RowPlayControls', () => ({
    MarkerPlay: ({ marker }: { marker: { markerId: string } }) => (
        <span data-testid="marker">{marker.markerId}</span>
    ),
}));
vi.mock('@/components/show/world/ShowWorldControls', () => ({
    ShowWorldControls: () => <div data-testid="world" />,
}));

afterEach(cleanup);

const marker = (markerId: string) => ({ mapId: 'm', markerId });

const tab = (sections: unknown[]) =>
    render(
        <NextIntlClientProvider locale="uk" messages={{ scenarioDesk }}>
            <LocationTab
                campaignId="c"
                page={
                    { id: 'pg', content: { sections } } as unknown as ScenarioPage
                }
                play={{ lookup: { show: null } } as unknown as ScenarioPlay}
            />
        </NextIntlClientProvider>
    );

describe('LocationTab', () => {
    it('lists section and row markers once', () => {
        tab([
            {
                marker: marker('a'),
                rows: [{ marker: marker('a') }, { marker: marker('b') }],
            },
        ]);

        expect(
            screen.getAllByTestId('marker').map((m) => m.textContent)
        ).toEqual(['a', 'b']);
        expect(screen.getByTestId('world')).toBeTruthy();
    });

    it('shows an empty state and keeps the world controls', () => {
        tab([{ rows: [{}] }]);

        expect(screen.getByText('Немає позначок')).toBeTruthy();
        expect(screen.getByTestId('world')).toBeTruthy();
    });
});
