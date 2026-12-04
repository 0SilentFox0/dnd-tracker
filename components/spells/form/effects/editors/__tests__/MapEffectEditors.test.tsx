// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/hooks/abilities/useAbilityComposition', () => ({
    useAbilityComposition: () => ({ variables: ['FelB'] }),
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

import { FogSightEditor } from '../FogSightEditor';
import { SetWeatherEditor } from '../SetWeatherEditor';
import { ShowTokensEditor } from '../ShowTokensEditor';

import { AbilityEditorProvider } from '@/components/abilities/editor/editor-context';
import { newSpellOnlyEffect } from '@/lib/utils/spells/editor/spell-only';
import { SpellEffectSchema } from '@/lib/utils/spells/model/schema';

const wrap = (node: React.ReactNode) =>
    render(
        <AbilityEditorProvider value={{ campaignId: 'c1', errorsByPath: {} }}>
            {node}
        </AbilityEditorProvider>
    );

describe('map effect editors', () => {
    afterEach(cleanup);

    it.each(['revealFog', 'remoteSensor', 'showTokens', 'setWeather', 'worldTravel'] as const)(
        'default %s passes the schema',
        (kind) => {
            expect(SpellEffectSchema.safeParse(newSpellOnlyEffect(kind)).success).toBe(
                true
            );
        }
    );

    it('FogSightEditor changes the anchor and enables movement', () => {
        const effect = newSpellOnlyEffect('remoteSensor') as never;

        const onChange = vi.fn();

        const { container } = wrap(
            <FogSightEditor effect={effect} path="effects.0" onChange={onChange} />
        );

        fireEvent.change(container.querySelector('[id="effects.0.at"]') as Element, {
            target: { value: 'caster' },
        });

        expect(onChange.mock.calls.at(-1)?.[0]).toMatchObject({ at: 'caster' });

        fireEvent.click(container.querySelector('[id="effects.0.move"]') as Element);

        expect(onChange.mock.calls.at(-1)?.[0]).toMatchObject({
            move: { feet: 30, by: 'bonusAction' },
        });
    });

    it('FogSightEditor shows move fields for a moving sensor', () => {
        const effect = {
            kind: 'remoteSensor',
            rounds: 10,
            at: 'aim',
            move: { feet: 30, by: 'bonusAction' },
        } as never;

        const { container } = wrap(
            <FogSightEditor effect={effect} path="effects.0" onChange={vi.fn()} />
        );

        expect(container.querySelector('[id="effects.0.move.by"]')).not.toBeNull();
    });

    it('SetWeatherEditor reports the picked weather', () => {
        const onChange = vi.fn();

        const { container } = wrap(
            <SetWeatherEditor
                effect={{ kind: 'setWeather', weather: 'rain' }}
                path="effects.0"
                onChange={onChange}
            />
        );

        fireEvent.change(container.querySelector('[id="effects.0.weather"]') as Element, {
            target: { value: 'clear' },
        });

        expect(onChange.mock.calls.at(-1)?.[0]).toEqual({
            kind: 'setWeather',
            weather: 'clear',
        });
    });

    it('ShowTokensEditor renders only the list filters', () => {
        const effect = newSpellOnlyEffect('showTokens') as never;

        const { container } = wrap(
            <ShowTokensEditor effect={effect} path="effects.0" onChange={vi.fn()} />
        );

        expect(container.querySelector('[id="effects.0.radiusFeet"]')).not.toBeNull();
    });
});
