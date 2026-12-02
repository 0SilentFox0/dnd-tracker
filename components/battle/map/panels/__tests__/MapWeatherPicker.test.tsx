// @vitest-environment happy-dom
import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MapWeatherPicker } from '../MapWeatherPicker';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

afterEach(cleanup);

function picker(current: 'rain' | null = 'rain') {
    const choose = vi.fn();

    const view = render(
        <MapWeatherPicker
            tool={{
                active: true,
                toggle: vi.fn(),
                close: vi.fn(),
                current,
                pending: false,
                choose,
            }}
        />
    );

    return { ...view, choose };
}

describe('MapWeatherPicker', () => {
    it('shows Clear + 7 effects with the current one pressed', () => {
        const { getByRole } = picker();

        for (const label of [
            'Ясно',
            'Дощ',
            'Гроза',
            'Сніг',
            'Хуртовина',
            'Туман',
            'Вогонь',
            'Гробниця',
        ])
            expect(getByRole('button', { name: label })).toBeTruthy();

        const labels = Array.from(
            getByRole('toolbar', { name: 'Погода' }).querySelectorAll('button'),
            (b) => b.textContent
        );

        expect(labels.indexOf('Гробниця')).toBe(labels.indexOf('Вогонь') + 1);
        expect(
            getByRole('button', { name: 'Дощ' }).getAttribute('aria-pressed')
        ).toBe('true');
        expect(
            getByRole('button', { name: 'Ясно' }).getAttribute('aria-pressed')
        ).toBe('false');
    });

    it('choosing forwards the kind, Clear sends null', () => {
        const { getByRole, choose } = picker();

        fireEvent.click(getByRole('button', { name: 'Сніг' }));
        expect(choose).toHaveBeenLastCalledWith('snow');

        fireEvent.click(getByRole('button', { name: 'Ясно' }));
        expect(choose).toHaveBeenLastCalledWith(null);
    });
});
