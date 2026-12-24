// @vitest-environment happy-dom
import { type ReactElement, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { AmountField } from '../AmountField';
import { FlatField } from '../FlatField';
import { TextField } from '../TextField';

import { pickOption } from '@/components/ui/__tests__/radix-select';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import type { Amount, Flat } from '@/lib/utils/abilities/schema';

afterEach(cleanup);

const stored = () => JSON.parse(screen.getByTestId('v').textContent || 'null');

const meta = (input: 'amount' | 'flat' | 'strings') =>
    ({ name: 'f', input, label: 'F' }) as never;

function AmountHost({ initial }: { initial?: Amount }) {
    const [value, setValue] = useState<Amount | undefined>(initial);

    return (
        <>
            <AmountField id="f" value={value} onChange={setValue} meta={meta('amount')} />
            <output data-testid="v">{JSON.stringify(value)}</output>
        </>
    );
}

function FlatHost({ initial }: { initial?: Flat }) {
    const [value, setValue] = useState<Flat | undefined>(initial);

    return (
        <>
            <FlatField id="f" value={value} onChange={setValue} meta={meta('flat')} />
            <output data-testid="v">{JSON.stringify(value)}</output>
        </>
    );
}

function ListHost() {
    const [value, setValue] = useState<string | unknown[] | undefined>();

    return (
        <>
            <TextField id="f" value={value} onChange={setValue} meta={meta('strings')} />
            <output data-testid="v">{JSON.stringify(value)}</output>
        </>
    );
}

const show = (ui: ReactElement) =>
    renderWithIntl(
        <QueryClientProvider client={new QueryClient()}>
            {ui}
        </QueryClientProvider>
    );

const pick = (mode: string) =>
    pickOption(
        screen.getAllByRole('combobox')[0],
        `abilities.fields.modes.${mode}`
    );

describe('amount mode', () => {
    it.each([
        ['1d6', 'number', 1],
        ['1d6', 'maxHp', { percentOf: 'maxHp', value: 50 }],
        ['1d6', 'spellRoll', { spellRoll: 100 }],
        ['1d6', 'formula', { formula: '1d6' }],
        [{ formula: 'level * 2' }, 'number', 1],
        [{ formula: 'level * 2' }, 'ownerAttack', { percentOf: 'ownerAttack', value: 100 }],
        [undefined, 'formula', { formula: '1' }],
        [7, 'formula', { formula: '7' }],
    ] as const)('%j -> %s', async (initial, mode, expected) => {
        await show(<AmountHost initial={initial as Amount} />);
        await pick(mode);

        expect(stored()).toEqual(expected);
    });
});

describe('flat mode', () => {
    it.each([
        [{ formula: 'level' }, 'number', 1],
        [{ formula: '3' }, 'number', 3],
        [undefined, 'formula', { formula: '1' }],
    ] as const)('%j -> %s', async (initial, mode, expected) => {
        await show(<FlatHost initial={initial as Flat} />);
        await pick(mode);

        expect(stored()).toEqual(expected);
    });
});

describe('list field', () => {
    it('a second item and a name with a space can be typed', async () => {
        await show(<ListHost />);

        const input = screen.getByRole('textbox') as HTMLInputElement;

        for (const text of ['fire', 'fire,', 'fire, ', 'fire, cold', 'fire, cold ', 'fire, cold iron']) {
            fireEvent.change(input, { target: { value: text } });
            expect(input.value).toBe(text);
        }

        expect(stored()).toEqual(['fire', 'cold iron']);
    });
});
