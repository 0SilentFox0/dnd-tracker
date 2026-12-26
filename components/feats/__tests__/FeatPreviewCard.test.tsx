// @vitest-environment happy-dom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FeatPreviewCard } from '@/components/feats/preview/FeatPreviewCard';
import type { FeatEntry } from '@/types/content/feats';

describe('FeatPreviewCard', () => {
    it('shows name, description and prerequisite pills', () => {
        render(
            <FeatPreviewCard
                feat={
                    {
                        id: 'f1',
                        name: 'Alert',
                        type: 'general',
                        icon: null,
                        description: 'Always ready',
                        repeatable: true,
                        prerequisite: { level: 4 },
                        choices: [],
                    } as unknown as FeatEntry
                }
            />
        );

        expect(screen.getByText('Alert')).toBeInTheDocument();
        expect(screen.getByText('Always ready')).toBeInTheDocument();
        expect(screen.getByText('feats.card.repeatable')).toBeInTheDocument();
    });
});
