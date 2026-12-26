// @vitest-environment happy-dom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { RacePreviewCard } from '@/components/races/preview/RacePreviewCard';
import type { Race } from '@/types/content/races';

describe('RacePreviewCard', () => {
    it('shows name, creature type and description', () => {
        render(
            <RacePreviewCard
                race={
                    {
                        id: 'r1',
                        name: 'Elf',
                        icon: null,
                        abilities: [],
                        passiveAbility: {
                            description: 'Keen senses',
                            creatureType: 'Humanoid',
                        },
                    } as unknown as Race
                }
            />
        );

        expect(screen.getByText('Elf')).toBeInTheDocument();
        expect(screen.getByText('Humanoid')).toBeInTheDocument();
        expect(screen.getByText('Keen senses')).toBeInTheDocument();
    });

    it('falls back to an ellipsis for an empty name', () => {
        render(<RacePreviewCard race={{ id: 'r1', name: '' } as Race} />);

        expect(screen.getByText('…')).toBeInTheDocument();
    });
});
