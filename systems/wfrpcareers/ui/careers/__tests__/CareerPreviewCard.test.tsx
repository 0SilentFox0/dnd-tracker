// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { CareerPreviewCard } from '@/systems/wfrpcareers/ui/careers/CareerPreviewCard';

enableRealIntl();

afterEach(cleanup);

const tier = (name: string) => ({
    name,
    characteristics: [],
    skills: [],
    talents: [],
    trappings: [],
});

describe('CareerPreviewCard', () => {
    it('shows name, class, tier track and a letter fallback instead of an icon', () => {
        render(
            <CareerPreviewCard
                data={{
                    name: 'Воїн',
                    icon: null,
                    class: 'Воїни',
                    tiers: [tier('A'), tier('B')],
                }}
            />
        );

        expect(screen.getByRole('heading', { name: 'Воїн' })).toBeTruthy();
        expect(screen.getByText('Воїни')).toBeTruthy();
        expect(screen.getByText('В')).toBeTruthy();
        expect(
            screen.getAllByRole('listitem').map((l) => l.textContent)
        ).toEqual(['A', 'B']);
    });

    it('keeps a placeholder title for an empty draft', () => {
        render(
            <CareerPreviewCard
                data={{ name: '', icon: null, class: null, tiers: [] }}
            />
        );

        expect(screen.getByRole('heading', { name: '…' })).toBeTruthy();
    });
});
