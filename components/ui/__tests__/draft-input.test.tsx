// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { DraftInput } from '@/components/ui/draft-input';
import { parseCommaList } from '@/lib/utils/common/format/text';

function Harness() {
    const [items, setItems] = useState(['fire']);

    return (
        <>
            <DraftInput
                aria-label="list"
                value={items.join(', ')}
                onChange={(text) => setItems(parseCommaList(text))}
            />
            <output data-testid="v">{items.join('|')}</output>
        </>
    );
}

const input = () => screen.getByLabelText('list') as HTMLInputElement;

describe('DraftInput', () => {
    afterEach(cleanup);

    it('keeps the comma and the space while the parsed value is live', () => {
        render(<Harness />);

        for (const text of ['fire,', 'fire, ', 'fire, cold ', 'fire, cold iron']) {
            fireEvent.change(input(), { target: { value: text } });
            expect(input().value).toBe(text);
        }

        expect(screen.getByTestId('v').textContent).toBe('fire|cold iron');
    });

    it('shows the stored value after blur', () => {
        render(<Harness />);
        fireEvent.change(input(), { target: { value: 'fire,  cold,' } });
        fireEvent.blur(input());

        expect(input().value).toBe('fire, cold');
    });
});
