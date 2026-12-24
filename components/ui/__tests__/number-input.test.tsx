// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NumberInput } from '@/components/ui/number-input';

function Harness({ initial }: { initial: number | undefined }) {
    const [value, setValue] = useState(initial);

    return (
        <>
            <NumberInput aria-label="n" value={value} onChange={setValue} />
            <output data-testid="v">{String(value)}</output>
            <button type="button" onClick={() => setValue(7)}>
                set
            </button>
        </>
    );
}

const input = () => screen.getByLabelText('n') as HTMLInputElement;

describe('NumberInput', () => {
    afterEach(cleanup);

    it('0 допустимий і не замінюється значенням за замовчуванням', () => {
        render(<Harness initial={10} />);
        fireEvent.change(input(), { target: { value: '0' } });

        expect(input().value).toBe('0');
        expect(screen.getByTestId('v').textContent).toBe('0');
    });

    it('порожнє поле лишається порожнім під час введення', () => {
        render(<Harness initial={10} />);
        fireEvent.change(input(), { target: { value: '' } });

        expect(input().value).toBe('');
        expect(screen.getByTestId('v').textContent).toBe('undefined');
    });

    it('«-» під час введення не скидається, «-2» — число', () => {
        render(<Harness initial={10} />);
        fireEvent.change(input(), { target: { value: '-' } });

        expect(input().value).toBe('-');
        expect(screen.getByTestId('v').textContent).toBe('10');

        fireEvent.change(input(), { target: { value: '-2' } });
        expect(screen.getByTestId('v').textContent).toBe('-2');
    });

    it('зовнішня зміна значення оновлює текст', () => {
        render(<Harness initial={10} />);
        fireEvent.click(screen.getByText('set'));

        expect(input().value).toBe('7');
    });

    describe('with a range', () => {
        const mount = (props: { emptyValue?: number; onSubmit?: () => void }) => {
            function Ranged() {
                const [value, setValue] = useState<number | undefined>(12);

                return (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            props.onSubmit?.();
                        }}
                    >
                        <NumberInput
                            aria-label="n"
                            min={5}
                            max={30}
                            value={value}
                            emptyValue={props.emptyValue as never}
                            onChange={setValue}
                        />
                        <output data-testid="v">{String(value)}</output>
                    </form>
                );
            }

            render(<Ranged />);
        };

        const type = (value: string) =>
            fireEvent.change(input(), { target: { value } });

        const stored = () => screen.getByTestId('v').textContent;

        it('15 can be typed when the minimum is 5', () => {
            mount({});
            type('1');
            expect(input().value).toBe('1');
            expect(stored()).toBe('5');

            type('15');
            expect(input().value).toBe('15');
            expect(stored()).toBe('15');
        });

        it('a number out of range is stored clamped and shown so on blur', () => {
            mount({});
            type('1');
            fireEvent.blur(input());
            expect(input().value).toBe('5');
            expect(stored()).toBe('5');

            type('120');
            expect(input().value).toBe('120');
            fireEvent.blur(input());
            expect(input().value).toBe('30');
            expect(stored()).toBe('30');
        });

        it('Enter shows the corrected number before the form is sent', () => {
            mount({});
            type('1');
            expect(fireEvent.keyDown(input(), { key: 'Enter' })).toBe(false);
            expect(input().value).toBe('5');
            expect(stored()).toBe('5');
            expect(fireEvent.keyDown(input(), { key: 'Enter' })).toBe(true);

            type('20');
            expect(fireEvent.keyDown(input(), { key: 'Enter' })).toBe(true);
            expect(stored()).toBe('20');
        });

        it.each(['-', 'abc'])(
            'Enter shows the stored number instead of the unfinished "%s"',
            (text) => {
                mount({});
                type(text);
                expect(fireEvent.keyDown(input(), { key: 'Enter' })).toBe(
                    false
                );
                expect(input().value).toBe('12');
                expect(stored()).toBe('12');
                expect(fireEvent.keyDown(input(), { key: 'Enter' })).toBe(true);
            }
        );

        it('a cleared field stays clear until blur and stores its empty value', () => {
            mount({ emptyValue: 10 });
            type('');
            expect(input().value).toBe('');
            expect(stored()).toBe('10');

            type('8');
            expect(stored()).toBe('8');

            type('');
            fireEvent.blur(input());
            expect(input().value).toBe('10');
        });

        it('arrows step inside the range', () => {
            mount({});
            fireEvent.keyDown(input(), { key: 'ArrowUp' });
            expect(stored()).toBe('13');

            type('5');
            fireEvent.keyDown(input(), { key: 'ArrowDown' });
            expect(stored()).toBe('5');
        });
    });

    it('unfinished text goes back to the stored number on blur', () => {
        render(<Harness initial={10} />);
        fireEvent.change(input(), { target: { value: '-' } });
        fireEvent.blur(input());

        expect(input().value).toBe('10');
    });

    it('decimal accepts a dot and a comma', () => {
        const onChange = vi.fn();

        render(
            <NumberInput
                aria-label="n"
                decimal
                value={1}
                onChange={onChange}
            />
        );
        fireEvent.change(input(), { target: { value: '0.5' } });
        fireEvent.change(input(), { target: { value: '0,25' } });

        expect(onChange.mock.calls).toEqual([[0.5], [0.25]]);
    });
});
