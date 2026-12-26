// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ScaleBoundFields } from '../scales/ScaleBoundFields';
import { ScaleStartFields } from '../scales/ScaleStartFields';

import '@/lib/test/install-systems';
import { parseRules } from '@/lib/utils/rules/schema';

const scalesOf = (raw: object) => parseRules(raw).scales.list;

const homm = scalesOf({ system: { key: 'homm' } });

const show = (scales: typeof homm, characteristics = {}) => {
    const onChange = vi.fn();

    render(
        <ScaleStartFields
            scales={scales}
            who="heroes"
            characteristics={characteristics as Record<string, unknown>}
            onChange={onChange}
        />
    );

    return onChange;
};

const input = () => screen.queryByRole('textbox') as HTMLInputElement | null;

afterEach(cleanup);

describe('the own courage of a hero in the form', () => {
    it('takes the bounds of the scale', () => {
        const onChange = show(homm);

        for (const [typed, stored] of [
            ['-9', -3],
            ['9', 3],
        ] as const) {
            fireEvent.change(input()!, { target: { value: typed } });

            expect(onChange).toHaveBeenLastCalledWith({
                ext: { scales: { courage: stored } },
            });
        }
    });

    it('shows the number the module kept', () => {
        show(homm, { ext: { morale: { value: 2 } } });

        expect(input()?.value).toBe('2');
    });

    it('asks to clear both places when emptied', () => {
        const onChange = show(homm, { ext: { morale: { value: 2 } } });

        fireEvent.change(input()!, { target: { value: '' } });
        fireEvent.blur(input()!);

        expect(onChange).toHaveBeenLastCalledWith({
            ext: { morale: { value: 2 }, scales: { courage: null } },
        });
    });

    it('stays empty once cleared', () => {
        show(homm, {
            ext: { morale: { value: 2 }, scales: { courage: null } },
        });

        expect(input()?.value).toBe('');
    });

    it.each([
        [
            'switched off',
            { system: { key: 'homm' }, morale: { enabled: false, cap: 3 } },
        ],
        ['a plain dnd5e campaign', { system: { key: 'dnd5e' } }],
    ])('is absent: %s', (_name, raw) => {
        show(scalesOf(raw));

        expect(input()).toBeNull();
    });
});

describe('the bound of the courage scale', () => {
    it('is saved as committed', () => {
        const onChange = vi.fn();

        render(<ScaleBoundFields id="c" scale={homm[0]} onChange={onChange} />);

        fireEvent.change(
            screen.getByLabelText('rulesBuilder.scales.editor.max'),
            { target: { value: '5' } }
        );

        expect(onChange).toHaveBeenLastCalledWith({ max: 5 });
    });
});
