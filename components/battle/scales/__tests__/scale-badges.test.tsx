// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ScaleBadges } from '../ScaleBadges';

import type { Scale } from '@/lib/utils/rules/scales/schema';
import type { BattleParticipant } from '@/types/battle';

const scale = (id: string, keep: 'battle' | 'always') =>
    ({ id, name: id, color: '#000', enabled: true, keep }) as Scale;

const participant = (value: number) =>
    ({
        battleData: {
            scales: {
                fear: { value, min: -3, max: 3 },
                tired: { value, min: 0, max: 6 },
            },
        },
    }) as unknown as BattleParticipant;

const scales = [scale('fear', 'battle'), scale('tired', 'always')];

afterEach(cleanup);

describe('scale badges', () => {
    it('hides a zero that starts over, keeps a kept one', () => {
        render(<ScaleBadges participant={participant(0)} scales={scales} />);

        expect(screen.getAllByText(/battle\.scales\.badge/)).toHaveLength(1);
    });

    it('shows both at a non-zero value', () => {
        render(<ScaleBadges participant={participant(2)} scales={scales} />);

        expect(screen.getAllByText(/battle\.scales\.badge/)).toHaveLength(2);
    });
});
