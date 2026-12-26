// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EnemyCard } from '../EnemyCard';

import { render } from '@/components/ui/__tests__/uk-intl';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import type { WorldEnemyPin } from '@/types/campaign/world';

enableRealIntl();

vi.mock('@/components/world/location/LocationPagePanel', () => ({
    LocationPagePanel: ({
        open,
        marker,
        dm,
    }: {
        open: boolean;
        marker: { id: string; subjectKind?: string };
        dm?: { notes: ReactNode; settings: ReactNode };
    }) =>
        open ? (
            <div data-testid="page-panel">
                {marker.id}:{marker.subjectKind}:{dm ? 'dm' : 'none'}
            </div>
        ) : null,
}));

afterEach(cleanup);

const enemy: WorldEnemyPin = {
    id: 'e1',
    mapId: 'm',
    name: 'Огр',
    icon: null,
    color: null,
    dmNote: 'Спить',
    x: 0.3,
    y: 0.4,
};

const setup = () => {
    const actions = { onSave: vi.fn(), onDelete: vi.fn(), onClose: vi.fn() };

    render(<EnemyCard enemy={enemy} actions={actions} campaignId="c1" />);

    return actions;
};

describe('EnemyCard', () => {
    it('uses the compact marker bar with the DM-only badge', () => {
        setup();

        expect(screen.getByText('лише ДМ')).toBeTruthy();
        expect(screen.getByText('Огр')).toBeTruthy();
        expect(screen.getByRole('dialog', { name: 'Огр' })).toBeTruthy();
    });

    it('deletes through an icon button', () => {
        const { onDelete } = setup();

        fireEvent.click(
            screen.getByRole('button', { name: 'Видалити ворога' })
        );

        expect(onDelete).toHaveBeenCalled();
    });

    it('opens the enemy page with the DM tabs', () => {
        setup();

        expect(screen.queryByTestId('page-panel')).toBeNull();

        fireEvent.click(
            screen.getByLabelText('Відкрити сторінку')
        );

        expect(screen.getByTestId('page-panel').textContent).toBe('e1:enemy:dm');
    });

    it('closes', () => {
        const { onClose } = setup();

        fireEvent.click(screen.getByRole('button', { name: 'Закрити' }));

        expect(onClose).toHaveBeenCalled();
    });
});
