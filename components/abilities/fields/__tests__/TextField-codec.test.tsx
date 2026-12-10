// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TextField } from '@/components/abilities/fields/TextField';
import type { LocalizedFieldMeta } from '@/lib/utils/abilities/registry/fields';
import { QUALITY_LIST_CODEC } from '@/systems/wfrp/rules/ability-effect-row-kit';

const meta = {
    name: 'qualities',
    label: 'Qualities',
    input: 'strings',
    listCodec: QUALITY_LIST_CODEC,
} as LocalizedFieldMeta;

const value = [
    { key: 'impale', minSl: 2 },
    { key: 'damaging' },
];

describe('TextField listCodec (weapon qualities)', () => {
    afterEach(cleanup);

    it('shows keys instead of [object Object]', () => {
        render(<TextField id="q" meta={meta} value={value as never} onChange={vi.fn()} />);

        expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe(
            'impale, damaging'
        );
    });

    it('keeps minSl of a quality that stays in the list', () => {
        const onChange = vi.fn();

        render(<TextField id="q" meta={meta} value={value as never} onChange={onChange} />);
        fireEvent.change(screen.getByRole('textbox'), {
            target: { value: 'impale, slow' },
        });

        expect(onChange).toHaveBeenCalledWith([
            { key: 'impale', minSl: 2 },
            { key: 'slow' },
        ]);
    });
});
