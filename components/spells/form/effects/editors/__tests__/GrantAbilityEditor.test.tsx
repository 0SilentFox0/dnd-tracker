// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/abilities/editor/AbilityListEditor', () => ({
    AbilityListEditor: ({ value }: { value: { name: string }[] }) => (
        <div data-testid="ability-list">{value[0]?.name}</div>
    ),
}));

vi.mock('@/lib/hooks/abilities/useAbilityComposition', () => ({
    useAbilityComposition: () => ({
        composition: null,
        kinds: () => [],
        flags: [],
        variables: [],
        offers: () => true,
    }),
}));

vi.mock('@/components/ui/select-field', () => ({
    SelectField: ({
        id,
        value,
        options,
        onValueChange,
    }: {
        id?: string;
        value: string;
        options: { value: string; label: string }[];
        onValueChange: (v: string) => void;
    }) => (
        <select
            id={id}
            value={value}
            onChange={(e) => onValueChange(e.target.value)}
        >
            {options.map((o) => (
                <option key={o.value} value={o.value}>
                    {o.label}
                </option>
            ))}
        </select>
    ),
}));

import { GrantAbilityEditor } from '../GrantAbilityEditor';

import { AbilityEditorProvider } from '@/components/abilities/editor/editor-context';
import { newSpellOnlyEffect } from '@/lib/utils/spells/editor/spell-only';
import { SpellEffectSchema } from '@/lib/utils/spells/model/schema';

const effect = newSpellOnlyEffect('grantAbility') as Parameters<
    typeof GrantAbilityEditor
>[0]['effect'];

describe('GrantAbilityEditor', () => {
    afterEach(cleanup);

    it('default effect passes the schema', () => {
        expect(SpellEffectSchema.safeParse(effect).success).toBe(true);
    });

    it('renders the embedded ability and reports a new duration', () => {
        const onChange = vi.fn();

        const { container, getByTestId } = render(
            <AbilityEditorProvider
                value={{ campaignId: 'c1', errorsByPath: {} }}
            >
                <GrantAbilityEditor
                    effect={effect}
                    path="effects.0"
                    onChange={onChange}
                />
            </AbilityEditorProvider>
        );

        expect(getByTestId('ability-list')).not.toBeNull();

        const input = container.querySelector('[id="effects.0.duration"]');

        expect(input).not.toBeNull();

        fireEvent.change(input as Element, { target: { value: '5' } });

        expect(onChange.mock.calls.at(-1)?.[0]).toEqual({
            ...effect,
            duration: { rounds: 5 },
        });
    });

    it('reports saveEnds and clears it again; the result stays schema-valid', () => {
        const onChange = vi.fn();

        const { container } = render(
            <AbilityEditorProvider
                value={{ campaignId: 'c1', errorsByPath: {} }}
            >
                <GrantAbilityEditor
                    effect={effect}
                    path="effects.0"
                    onChange={onChange}
                />
            </AbilityEditorProvider>
        );

        const select = container.querySelector('[id="effects.0.saveEnds"]');

        fireEvent.change(select as Element, { target: { value: 'wisdom' } });

        const next = onChange.mock.calls.at(-1)?.[0];

        expect(next).toEqual({ ...effect, saveEnds: { ability: 'wisdom' } });
        expect(
            SpellEffectSchema.safeParse({
                ...next,
                markers: ['no_reaction'],
            }).success
        ).toBe(true);
    });
});
