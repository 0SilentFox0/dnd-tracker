// @vitest-environment happy-dom
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SpellTargetFilterFields } from '@/components/spells/form/fields/SpellTargetFilterFields';
import {
    SpellTargetingFields,
    type TargetingValue,
} from '@/components/spells/form/fields/SpellTargetingFields';
import { getDefaultSpellFormData } from '@/components/spells/form/spell-form-defaults';
import type { SpellTargetFilter } from '@/lib/utils/spells/model/schema';

Object.assign(Element.prototype, {
    hasPointerCapture: () => false,
    releasePointerCapture: () => {},
    scrollIntoView: () => {},
});

afterEach(cleanup);

const byId = (id: string) => document.getElementById(id);

async function pick(triggerId: string, option: string) {
    const trigger = byId(triggerId);

    if (!trigger) throw new Error(triggerId);

    fireEvent.pointerDown(trigger, {
        button: 0,
        ctrlKey: false,
        pointerType: 'mouse',
    });
    fireEvent.click(await screen.findByRole('option', { name: option }));
}

describe('SpellTargetFilterFields', () => {
    it('renders every filter field', () => {
        render(
            <SpellTargetFilterFields value={undefined} onChange={vi.fn()} />
        );

        for (const id of [
            'filter-creature-types',
            'filter-exclude-types',
            'filter-tags',
            'filter-max-cr',
            'filter-max-cr-level',
            'filter-size-min',
            'filter-size-max',
            'filter-fly',
            'filter-los',
        ])
            expect(byId(id), id).not.toBeNull();
    });

    it('sizes.max change reports a minimal filter', async () => {
        const onChange = vi.fn();

        render(
            <SpellTargetFilterFields value={undefined} onChange={onChange} />
        );

        fireEvent.click(screen.getByText('spellEditor.filter.title'));

        await pick('filter-size-max', 'spellEditor.filter.sizes.medium');

        expect(onChange).toHaveBeenCalledWith({ sizes: { max: 'medium' } });
    });

    it('clearing the last field reports undefined', async () => {
        const onChange = vi.fn();

        const value: SpellTargetFilter = { sizes: { max: 'medium' } };

        render(<SpellTargetFilterFields value={value} onChange={onChange} />);

        fireEvent.click(screen.getByText('spellEditor.filter.title'));

        await pick('filter-size-max', '—');

        expect(onChange).toHaveBeenCalledWith(undefined);
    });
});

function Harness({ kind }: { kind: 'self' | 'allAllies' | 'enemy' }) {
    const base = getDefaultSpellFormData();

    const [value, setValue] = useState<TargetingValue>({
        targeting:
            kind === 'enemy' ? { kind: 'enemy' as const, range: 30 } : { kind },
        resolution: base.resolution,
    });

    return (
        <QueryClientProvider client={new QueryClient()}>
            <SpellTargetingFields value={value} onChange={setValue} />
        </QueryClientProvider>
    );
}

describe('SpellTargetingFields filter section', () => {
    it.each(['self', 'allAllies'] as const)('is hidden for %s', (kind) => {
        render(<Harness kind={kind} />);

        expect(byId('filter-size-max')).toBeNull();
    });

    it('is shown for enemy', () => {
        render(<Harness kind="enemy" />);

        expect(byId('filter-size-max')).not.toBeNull();
    });
});
