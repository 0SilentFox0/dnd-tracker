// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CareerRow } from '@/systems/wfrpcareers/ui/dm/CareerRow';

import { ContentAccessProvider } from '@/lib/hooks/common';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import type { CareerData } from '@/systems/wfrpcareers/rules/types';

enableRealIntl();

const career = {
    id: 'c1',
    name: 'Scribe',
    icon: null,
    class: null,
    tiers: [],
} as unknown as CareerData;

describe('CareerRow', () => {
    afterEach(cleanup);

    it('offers Edit and Delete to editors', () => {
        const onOpen = vi.fn();

        render(
            <CareerRow career={career} onOpen={onOpen} onDelete={vi.fn()} />
        );

        fireEvent.click(screen.getByRole('button', { name: 'Редагувати' }));

        expect(onOpen).toHaveBeenCalled();
        expect(screen.getByRole('button', { name: 'Видалити' })).toBeTruthy();
    });

    it('offers only Open to read-only viewers', () => {
        render(
            <ContentAccessProvider canEdit={false}>
                <CareerRow
                    career={career}
                    onOpen={vi.fn()}
                    onDelete={vi.fn()}
                />
            </ContentAccessProvider>
        );

        expect(screen.getByRole('button', { name: 'Відкрити' })).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Видалити' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Редагувати' })).toBeNull();
    });
});
