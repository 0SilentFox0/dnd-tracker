// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const rules = vi.hoisted(() => ({ key: 'wfrp' }));

vi.mock('@/lib/hooks/spells', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/spells')>()),
    useSpellGroups: () => ({ data: [] }),
}));

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignScales: () => [],
    useCampaignRules: () => ({ data: { system: { key: rules.key } } }),
}));

vi.mock('@/lib/hooks/units', () => ({
    useUnitsCompact: () => ({ data: [], isLoading: false }),
}));

vi.mock('@/components/ui/select-field', () => ({
    SelectField: ({
        value,
        options,
    }: {
        value: string;
        options: { value: string; label: string }[];
    }) => (
        <select value={value} onChange={() => undefined}>
            <option value="">—</option>
            {options.map((o) => (
                <option key={o.value} value={o.value} data-testid={o.value} />
            ))}
        </select>
    ),
}));

import { EffectListEditor } from '../EffectListEditor';
import { SpellEffectCard } from '../SpellEffectCard';

import { AbilityEditorProvider } from '@/components/abilities/editor/editor-context';
import { newSpellOnlyEffect } from '@/lib/utils/spells/editor/spell-only';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';

const hot = (over: object = {}) =>
    ({
        kind: 'hot',
        healPerRound: 2,
        duration: { rounds: 2 },
        ...over,
    }) as SpellEffect;

const thorns = (over: object = {}) =>
    ({
        kind: 'flag',
        flag: 'thorns',
        damage: 5,
        damageType: 'cold',
        attackKinds: ['melee'],
        ...over,
    }) as SpellEffect;

function show(key: string, effect: SpellEffect) {
    rules.key = key;

    return render(
        <AbilityEditorProvider value={{ campaignId: 'c1', errorsByPath: {} }}>
            <SpellEffectCard
                effect={effect}
                path="effects.0"
                actions={{ onChange: vi.fn() }}
            />
        </AbilityEditorProvider>
    ).container;
}

const field = (c: HTMLElement, name: string) =>
    c.querySelector(`[id="effects.0.${name}"]`);

describe('temporary hit points in the effect editors', () => {
    afterEach(cleanup);

    it.each([
        ['wfrp', 0],
        ['d20', 1],
        ['dnd5e', 1],
    ])('%s offers the effect in %i places of each list', (key, n) => {
        show(key, hot());
        expect(screen.queryAllByTestId('tempHp')).toHaveLength(n);
        cleanup();

        show(key, newSpellOnlyEffect('moveSelf'));
        expect(screen.queryAllByTestId('tempHp')).toHaveLength(n);
        cleanup();

        rules.key = key;
        render(
            <AbilityEditorProvider
                value={{ campaignId: 'c1', errorsByPath: {} }}
            >
                <EffectListEditor
                    effects={[{ kind: 'heal', amount: 1 }]}
                    path="effects"
                    limits={{ min: 1 }}
                    labels={{ add: '+' }}
                    onChange={vi.fn()}
                />
            </AbilityEditorProvider>
        );
        expect(screen.queryAllByTestId('tempHp')).toHaveLength(n);
    });

    it('fields that need them go with them, a stored value stays', () => {
        expect(field(show('dnd5e', hot()), 'temp')).not.toBeNull();
        cleanup();
        expect(field(show('wfrp', hot()), 'temp')).toBeNull();
        cleanup();
        expect(
            field(show('wfrp', hot({ temp: true })), 'temp')
        ).not.toBeNull();
        cleanup();

        expect(field(show('dnd5e', thorns()), 'whileTempHp')).not.toBeNull();
        cleanup();
        expect(field(show('wfrp', thorns()), 'whileTempHp')).toBeNull();
        cleanup();
        expect(
            field(show('wfrp', thorns({ whileTempHp: true })), 'whileTempHp')
        ).not.toBeNull();
    });

    it('a new form of a transformation cannot take them where there are none', () => {
        const transform = newSpellOnlyEffect('transform');

        show('dnd5e', transform);
        expect(screen.queryAllByTestId('pool')).toHaveLength(1);
        cleanup();

        show('wfrp', transform);
        expect(screen.queryAllByTestId('pool')).toHaveLength(0);
        cleanup();

        show('wfrp', { ...transform, hpMode: 'tempHp' } as SpellEffect);
        expect(screen.queryAllByTestId('pool')).toHaveLength(1);
    });
});
