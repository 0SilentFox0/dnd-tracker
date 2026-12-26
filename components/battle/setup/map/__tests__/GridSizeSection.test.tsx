// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GridSizeSection } from '../sections/GridSizeSection';

import { useBattleMapEditor } from '@/lib/hooks/battles/setup/map/useBattleMapEditor';

vi.mock('next-intl', () => ({
    useTranslations: (ns?: string) => (key: string) => `${ns}.${key}`,
}));
vi.mock('../shared/GridCalibration', () => ({
    GridCalibration: () => <div data-testid="calibration" />,
}));
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useImageSize: () => null,
}));

afterEach(cleanup);

function Harness() {
    return <GridSizeSection editor={useBattleMapEditor(null)} />;
}

describe('GridSizeSection', () => {
    it('hosts grid opacity and a collapsible fine calibration, without the biome', () => {
        const { container } = render(<Harness />);

        expect(container.querySelector('#map-opacity')).not.toBeNull();
        expect(container.querySelector('#map-biome')).toBeNull();
        expect(
            screen.getByRole('button', {
                name: 'battleSetup.map.preciseCalibration',
            })
        ).toBeTruthy();
        expect(container.querySelector('#map-cell-size')).not.toBeNull();
    });
});
