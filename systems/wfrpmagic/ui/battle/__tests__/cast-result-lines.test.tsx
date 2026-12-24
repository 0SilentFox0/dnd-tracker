// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { CastResultLines } from '../CastResultLines';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import type { PercentileCastDetails } from '@/systems/wfrp/rules/percentile/details';

enableRealIntl();

const cast = (
    over: Partial<PercentileCastDetails> = {}
): PercentileCastDetails => ({
    roll: 30,
    target: 45,
    sl: 1,
    cn: 4,
    channelled: 0,
    armourSl: 0,
    doubles: false,
    outcome: 'success',
    overcastSteps: 0,
    miscast: null,
    ...over,
});

describe('CastResultLines', () => {
    afterEach(cleanup);

    it('shows the outcome title and the roll line only for a plain cast', () => {
        render(<CastResultLines cast={cast()} />);
        expect(screen.getByText('Каст вдався')).toBeInTheDocument();
        expect(
            screen.getByText('30 / 45 · РУ 1 проти СН 4')
        ).toBeInTheDocument();
        expect(screen.queryByText(/Оверкаст/)).toBeNull();
        expect(screen.queryByText(/збій/)).toBeNull();
    });

    it('joins channel and armour modifiers and shows overcast and miscast', () => {
        render(
            <CastResultLines
                cast={cast({
                    outcome: 'fumble',
                    channelled: 2,
                    armourSl: 1,
                    overcastSteps: 3,
                    miscast: 'major',
                })}
            />
        );
        expect(screen.getByText('Провал касту')).toBeInTheDocument();
        expect(
            screen.getByText('Накопичено +2 РУ · броня −1')
        ).toBeInTheDocument();
        expect(screen.getByText('Оверкаст ×3')).toBeInTheDocument();
        expect(screen.getByText('Великий збій магії')).toBeInTheDocument();
    });

    it.each([
        [{ kind: 'sl' as const }, 'Витрачено Удачу: +1 РУ'],
        [
            { kind: 'reroll' as const, firstRoll: 77 },
            'Витрачено Удачу: перекидання (перший кидок 77)',
        ],
        [{ kind: 'reroll' as const }, 'Удача: Перекинути'],
    ])('describes fortune %j', (fortune, text) => {
        render(<CastResultLines cast={cast({ fortune })} />);
        expect(screen.getByText(text)).toBeInTheDocument();
    });
});
