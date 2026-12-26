// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SheetEffectEditor } from '../editors/SheetEffectEditor';

import { newSpellOnlyEffect } from '@/lib/utils/spells/editor/spell-only';
import type { SheetEffectSpellEffect } from '@/lib/utils/spells/model/fields/utility-effects';

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>
        {children}
    </QueryClientProvider>
);

describe('SheetEffectEditor', () => {
    afterEach(cleanup);

    it('edits the duration amount', () => {
        const onChange = vi.fn();

        const effect = newSpellOnlyEffect(
            'sheetEffect'
        ) as SheetEffectSpellEffect;

        render(
            <SheetEffectEditor
                effect={effect}
                path="effects.0"
                onChange={onChange}
            />,
            { wrapper }
        );

        fireEvent.change(
            document.getElementById('effects.0.duration.amount') as Element,
            { target: { value: '8' } }
        );

        expect(onChange).toHaveBeenCalledWith({
            ...effect,
            duration: { amount: 8, unit: 'hour' },
        });
    });

    it('a non-numeric amount becomes a formula', () => {
        const onChange = vi.fn();

        const effect = newSpellOnlyEffect(
            'sheetEffect'
        ) as SheetEffectSpellEffect;

        render(
            <SheetEffectEditor
                effect={effect}
                path="effects.0"
                onChange={onChange}
            />,
            { wrapper }
        );

        fireEvent.change(
            document.getElementById('effects.0.duration.amount') as Element,
            { target: { value: 'wpb' } }
        );

        expect(onChange).toHaveBeenCalledWith({
            ...effect,
            duration: { amount: { formula: 'wpb' }, unit: 'hour' },
        });
    });
});
