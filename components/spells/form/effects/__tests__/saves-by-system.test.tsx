// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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

vi.mock('@/components/ui/select-field', () => ({
    SelectField: ({
        id,
        value,
        options = [],
        onValueChange,
    }: {
        id?: string;
        value: string;
        options?: { value: string }[];
        onValueChange: (v: string) => void;
    }) => (
        <select
            id={id}
            value={value}
            onChange={(e) => onValueChange(e.target.value)}
        >
            <option value="">—</option>
            {options.map((o) => (
                <option key={o.value} value={o.value} />
            ))}
        </select>
    ),
}));

import { SpellTargetingFields } from '../../fields/SpellTargetingFields';
import { SpellEffectCard } from '../SpellEffectCard';
import { ZoneTriggerEditor } from '../ZoneTriggerEditor';

import { AbilityEditorProvider } from '@/components/abilities/editor/editor-context';
import { newSpellOnlyEffect } from '@/lib/utils/spells/editor/spell-only';
import type { SpellEffect, ZoneTrigger } from '@/lib/utils/spells/model/schema';
import type { SpellResolution } from '@/types/content/spells';

afterEach(cleanup);

const NOTE = 'abilityEditor.fields.foreignSave';

const show = (key: string, node: React.ReactNode) => {
    cleanup();
    rules.key = key;

    render(
        <AbilityEditorProvider value={{ campaignId: 'c1', errorsByPath: {} }}>
            {node}
        </AbilityEditorProvider>
    );
};

const byId = (id: string) => document.querySelector(`[id="${id}"]`);

const optionsOf = (id: string) =>
    [...(byId(id)?.querySelectorAll('option') ?? [])].map((o) => o.value);

const noted = () => screen.queryAllByText(NOTE).length;

describe('the trigger of a zone', () => {
    const zone = (value: ZoneTrigger, onChange = vi.fn()) => (
        <ZoneTriggerEditor
            value={value}
            path="z"
            label="Enter"
            onChange={onChange}
        />
    );

    it('offers a save only where there are saves', () => {
        show('dnd5e', zone({ effects: [] }));
        expect(optionsOf('z.check')).toContain('save');

        show('wfrp', zone({ effects: [] }));
        expect(optionsOf('z.check')).not.toContain('save');
        expect(optionsOf('z.check')).toContain('attack');
        expect(noted()).toBe(0);
    });

    it('keeps a stored one with a note until it is removed', () => {
        const onChange = vi.fn();

        show('wfrp', zone({ save: { ability: 'wisdom' }, effects: [] }, onChange));
        expect(optionsOf('z.check')).toContain('save');
        expect(noted()).toBe(1);

        fireEvent.change(byId('z.check') as Element, {
            target: { value: 'none' },
        });
        expect(onChange.mock.lastCall?.[0]).toEqual({ effects: [] });
    });
});

describe('the check of a spell', () => {
    const fields = (resolution: SpellResolution, magic: boolean) => (
        <SpellTargetingFields
            value={{ targeting: { kind: 'enemy' }, resolution }}
            onChange={vi.fn()}
            classesEnabled
            magic={magic}
        />
    );

    it('offers a save only where there are saves, keeps a stored one', () => {
        show('dnd5e', fields({ kind: 'auto' }, false));
        expect(optionsOf('resolution')).toContain('save');

        for (const magic of [true, false]) {
            show('wfrp', fields({ kind: 'auto' }, magic));
            expect(optionsOf('resolution')).not.toContain('save');
            expect(noted()).toBe(0);

            show(
                'wfrp',
                fields(
                    { kind: 'save', ability: 'dexterity', onSuccess: 'half' },
                    magic
                )
            );
            expect(optionsOf('resolution')).toContain('save');
            expect(noted()).toBe(1);
        }
    });
});

describe('spell effects with a save of their own', () => {
    const card = (effect: SpellEffect) => (
        <SpellEffectCard
            effect={effect}
            path="e"
            actions={{ onChange: vi.fn() }}
        />
    );

    it.each([
        ['hitRider', 'save.on', { save: { ability: 'wisdom', onFail: [] } }],
        ['grantAbility', 'saveEnds', { saveEnds: { ability: 'wisdom' } }],
    ] as const)('%s', (kind, field, stored) => {
        const effect = newSpellOnlyEffect(kind);

        show('dnd5e', card(effect));
        expect(byId(`e.${field}`)).not.toBeNull();

        show('wfrp', card(effect));
        expect(byId(`e.${field}`)).toBeNull();
        expect(noted()).toBe(0);

        show('wfrp', card({ ...effect, ...stored } as SpellEffect));
        expect(byId(`e.${field}`)).not.toBeNull();
        expect(noted()).toBe(1);
    });
});
