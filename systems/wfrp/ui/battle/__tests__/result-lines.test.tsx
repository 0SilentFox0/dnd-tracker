// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { PercentileResultLines } from '../PercentileResultLines';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import type { PercentileAttackDetails } from '@/systems/wfrp/rules/percentile/details';

enableRealIntl();

const attack = (
    over: Partial<PercentileAttackDetails> = {}
): PercentileAttackDetails => ({
    roll: 22,
    target: 40,
    sl: 2,
    netSl: 1,
    location: 'arm',
    doubles: false,
    ...over,
});

describe('PercentileResultLines', () => {
    afterEach(cleanup);

    it('shows net SL only when the defender is hidden, and a miss has no location', () => {
        render(<PercentileResultLines p={attack()} hit={false} />);
        expect(screen.getByText('Кидок 22 проти 40')).toBeInTheDocument();
        expect(screen.getByText('РУ 1')).toBeInTheDocument();
        expect(screen.queryByText(/Локація/)).toBeNull();
        expect(screen.queryByText('Momentum отримано')).toBeNull();
    });

    it('shows defender SL, location and momentum gained on an opposed hit', () => {
        render(
            <PercentileResultLines
                p={attack({
                    defender: { kind: 'dodge', roll: 50, sl: 0, target: 30 },
                })}
                hit
            />
        );
        expect(
            screen.getByText('РУ 2 · захист 0 · чистий 1')
        ).toBeInTheDocument();
        expect(screen.getByText('Локація: рука')).toBeInTheDocument();
        expect(screen.getByText('Momentum отримано')).toBeInTheDocument();
    });

    it('opposed flag keeps momentum gain without a visible defender; spent is shown', () => {
        render(
            <PercentileResultLines
                p={attack({ opposed: true, momentumUsed: true })}
                hit
            />
        );
        expect(screen.getByText('Momentum отримано')).toBeInTheDocument();
        expect(screen.getByText('Momentum витрачено')).toBeInTheDocument();
    });

    it('describes a fortune reroll', () => {
        render(
            <PercentileResultLines
                p={attack({ fortune: { kind: 'reroll', firstRoll: 91 } })}
                hit={false}
            />
        );
        expect(
            screen.getByText('Витрачено Удачу: перекидання (перший кидок 91)')
        ).toBeInTheDocument();
    });
});
