// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ArtifactPreviewCard } from '@/components/artifacts/form/ArtifactPreviewCard';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

afterEach(cleanup);

const base = {
    id: '',
    name: 'Ring',
    icon: null,
    rarity: 'rare',
    slot: 'ring',
    description: 'Shiny',
    effects: [],
    setName: null,
    holderName: null,
};

describe('ArtifactPreviewCard', () => {
    it('shows name, description and a letter fallback without an icon', () => {
        render(<ArtifactPreviewCard item={base} />);

        expect(screen.getByRole('heading', { name: 'Ring' })).toBeTruthy();
        expect(screen.getByText('Shiny')).toBeTruthy();
        expect(screen.getByText('R')).toBeTruthy();
    });

    it('renders an empty name placeholder and the set footer', () => {
        render(
            <ArtifactPreviewCard
                item={{ ...base, name: '', setName: 'Dragon' }}
            />
        );

        expect(screen.getByRole('heading', { name: '…' })).toBeTruthy();
        expect(screen.getByText(/Dragon/)).toBeTruthy();
    });
});
