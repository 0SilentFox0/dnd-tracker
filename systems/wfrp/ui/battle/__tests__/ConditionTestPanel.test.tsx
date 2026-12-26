// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConditionTestPanel } from '../ConditionTestPanel';

import type { ConditionTestPanelProps } from '@/components/systems/types';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import {
    type ConditionTestPanel as Panel,
    useConditionTestPanel,
} from '@/systems/wfrp/hooks/useConditionTestPanel';

enableRealIntl();
vi.mock('@/systems/wfrp/hooks/useConditionTestPanel', () => ({
    useConditionTestPanel: vi.fn(),
}));

const hero = {} as unknown as ConditionTestPanelProps['hero'];

const panel = (over: Partial<Panel> = {}): Panel => ({
    items: [
        {
            key: 'prone',
            label: 'Збитий',
            stand: true,
            testable: true,
            fortune: false,
            powers: [],
        },
        {
            key: 'stunned',
            label: 'Приголомшений',
            stand: false,
            testable: true,
            fortune: false,
            powers: [],
        },
    ],
    attempt: vi.fn(),
    removeWithFortune: vi.fn(),
    isPending: false,
    ...over,
});

describe('ConditionTestPanel', () => {
    beforeEach(() => vi.mocked(useConditionTestPanel).mockReset());
    afterEach(cleanup);

    it('renders nothing without a panel', () => {
        vi.mocked(useConditionTestPanel).mockReturnValue(null);

        const { container } = render(<ConditionTestPanel hero={hero} />);

        expect(container).toBeEmptyDOMElement();
    });

    it('a stand condition is attempted immediately without a roll', () => {
        const p = panel();

        vi.mocked(useConditionTestPanel).mockReturnValue(p);
        render(<ConditionTestPanel hero={hero} />);
        fireEvent.click(screen.getByRole('button', { name: 'Встати' }));
        expect(p.attempt).toHaveBeenCalledWith('prone', undefined, undefined);
    });

    it('other conditions expand a roll source; auto attempts without a roll', () => {
        const p = panel();

        vi.mocked(useConditionTestPanel).mockReturnValue(p);
        render(<ConditionTestPanel hero={hero} />);

        const toggle = screen.getByRole('button', {
            name: 'Спробувати зняти: Приголомшений',
        });

        expect(toggle).toHaveAttribute('aria-expanded', 'false');
        fireEvent.click(toggle);
        expect(toggle).toHaveAttribute('aria-expanded', 'true');
        fireEvent.click(screen.getByRole('button', { name: 'Авто-кидок' }));
        expect(p.attempt).toHaveBeenCalledWith('stunned', undefined, undefined);
        expect(toggle).toHaveAttribute('aria-expanded', 'false');
    });

    it('a ticked session power rides along with the attempt', () => {
        const p = panel({
            items: [
                {
                    key: 'poisoned',
                    label: 'Отруєний',
                    stand: false,
                    testable: true,
                    fortune: false,
                    powers: [{ key: 'k1', source: 'Загартований' }],
                },
            ],
        });

        vi.mocked(useConditionTestPanel).mockReturnValue(p);
        render(<ConditionTestPanel hero={hero} />);
        fireEvent.click(
            screen.getByRole('button', { name: 'Спробувати зняти: Отруєний' })
        );
        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(screen.getByRole('button', { name: 'Авто-кидок' }));
        expect(p.attempt).toHaveBeenCalledWith('poisoned', undefined, 'k1');
    });

    it('a power ticked under one condition does not ride with another', () => {
        const other = (key: string, label: string, power: string) => ({
            key,
            label,
            stand: false,
            testable: true,
            fortune: false,
            powers: [{ key: power, source: power }],
        });

        const p = panel({
            items: [
                other('poisoned', 'Отруєний', 'k1'),
                other('stunned', 'Приголомшений', 'k2'),
                {
                    key: 'prone',
                    label: 'Збитий',
                    stand: true,
                    testable: true,
                    fortune: false,
                    powers: [],
                },
            ],
        });

        vi.mocked(useConditionTestPanel).mockReturnValue(p);
        render(<ConditionTestPanel hero={hero} />);

        const open = (name: string) =>
            fireEvent.click(
                screen.getByRole('button', {
                    name: `Спробувати зняти: ${name}`,
                })
            );

        open('Отруєний');
        fireEvent.click(screen.getByRole('checkbox'));
        open('Приголомшений');
        fireEvent.click(screen.getByRole('button', { name: 'Встати' }));
        expect(p.attempt).toHaveBeenLastCalledWith(
            'prone',
            undefined,
            undefined
        );

        open('Приголомшений');
        fireEvent.click(screen.getByRole('button', { name: 'Авто-кидок' }));
        expect(p.attempt).toHaveBeenLastCalledWith(
            'stunned',
            undefined,
            undefined
        );
    });

    it('manual source passes the typed roll', () => {
        const p = panel();

        vi.mocked(useConditionTestPanel).mockReturnValue(p);
        render(<ConditionTestPanel hero={hero} />);
        fireEvent.click(
            screen.getByRole('button', {
                name: 'Спробувати зняти: Приголомшений',
            })
        );
        fireEvent.click(screen.getByRole('button', { name: 'Вручну' }));
        fireEvent.change(screen.getByLabelText('1–100'), {
            target: { value: '64' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Кинути' }));
        expect(p.attempt).toHaveBeenCalledWith('stunned', 64, undefined);
    });

    it('clicking the open toggle again collapses it; pending disables every row', () => {
        vi.mocked(useConditionTestPanel).mockReturnValue(panel());

        const { rerender } = render(<ConditionTestPanel hero={hero} />);

        const toggle = screen.getByRole('button', {
            name: 'Спробувати зняти: Приголомшений',
        });

        fireEvent.click(toggle);
        fireEvent.click(toggle);
        expect(toggle).toHaveAttribute('aria-expanded', 'false');

        vi.mocked(useConditionTestPanel).mockReturnValue(
            panel({ isPending: true })
        );
        rerender(<ConditionTestPanel hero={hero} />);
        expect(screen.getByRole('button', { name: 'Встати' })).toBeDisabled();
        expect(toggle).toBeDisabled();
    });
});
