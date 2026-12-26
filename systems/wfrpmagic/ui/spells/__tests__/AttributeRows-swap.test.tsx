// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import {
    pickOption,
} from '@/components/ui/__tests__/radix-select';
import type { SpellMagic } from '@/lib/utils/spells/model/schema';
import { AttributeRows } from '@/systems/wfrpmagic/ui/spells/AttributeRows';

const conditions = ['prone', 'stunned'].map((key) => ({
    key,
    maxLevel: null,
    endTest: null,
    timed: true,
    label: key,
}));

function Harness() {
    const [magic, setMagic] = useState({
        attribute: {
            condition: 'prone',
            ifState: { condition: 'prone', swap: 'unconscious' },
        },
    } as unknown as SpellMagic);

    return (
        <>
            <AttributeRows
                magic={magic}
                set={(patch) => setMagic((m) => ({ ...m, ...patch }))}
                conditions={conditions}
                te={(key) => key}
            />
            <output data-testid="json">{JSON.stringify(magic)}</output>
        </>
    );
}

describe('AttributeRows', () => {
    afterEach(cleanup);

    it('moves the swap along with the condition it upgrades', async () => {
        render(<Harness />);

        const select = document.getElementById('magic-attribute-0')!;



        await pickOption(select, 'condition.stunned');

        const magic = JSON.parse(
            screen.getByTestId('json').textContent ?? '{}'
        ) as { attribute: { ifState: object } };

        expect(magic.attribute.ifState).toEqual({
            condition: 'stunned',
            swap: 'unconscious',
        });
    });
});
