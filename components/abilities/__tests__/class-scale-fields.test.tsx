// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { pickOption } from '@/components/ui/__tests__/radix-select';

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: undefined }),
}));

import { AbilityEditorProvider } from '@/components/abilities/editor/editor-context';
import { AmountField } from '@/components/abilities/fields/AmountField';
import { FlatField } from '@/components/abilities/fields/FlatField';
import type { LocalizedFieldMeta } from '@/lib/utils/abilities/registry/fields';
import type { ClassColumn } from '@/systems/d20/types/classes';

const values = Array(20).fill('2');

const columns: ClassColumn[] = [
    { key: 'rages', label: 'Rages', values },
    { key: 'rage-damage', label: 'Rage Damage', values },
];

const meta = {
    name: 'flat',
    label: 'Значення',
    input: 'flat',
} as LocalizedFieldMeta;

function Harness({
    kind,
    initial,
    withColumns = true,
}: {
    kind: 'flat' | 'amount';
    initial: unknown;
    withColumns?: boolean;
}) {
    const [v, setV] = useState<unknown>(initial);

    const Field = kind === 'flat' ? FlatField : AmountField;

    return (
        <AbilityEditorProvider
            value={{
                campaignId: 'c',
                errorsByPath: {},
                ...(withColumns && { classColumns: columns }),
            }}
        >
            <Field
                id="f"
                meta={meta}
                value={v as never}
                onChange={(x: unknown) => setV(x)}
            />
            <output data-testid="v">{JSON.stringify(v ?? null)}</output>
        </AbilityEditorProvider>
    );
}

describe.each(['flat', 'amount'] as const)('%s: class table mode', (kind) => {
    afterEach(cleanup);

    it('shows the column picker for a scale value and switches the column', async () => {
        render(<Harness kind={kind} initial={{ scale: 'rages' }} />);

        const select = screen.getByLabelText('abilities.fields.classColumn');

        expect(select.textContent).toContain('rages');

        await pickOption(select, /Rage Damage/);

        expect(screen.getByTestId('v').textContent).toBe(
            '{"scale":"rage-damage"}'
        );
    });

    it('outside a class form a scale value is shown read-only with a hint', () => {
        render(
            <Harness
                kind={kind}
                initial={{ scale: 'rages' }}
                withColumns={false}
            />
        );

        expect(
            screen.queryByLabelText('abilities.fields.classColumn')
        ).toBeNull();
        expect(
            screen.getByText('abilities.fields.classRefOutside')
        ).toBeTruthy();
    });
});
