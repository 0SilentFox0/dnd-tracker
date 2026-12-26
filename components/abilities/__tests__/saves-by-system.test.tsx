// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const rules = vi.hoisted(() => ({ key: 'wfrp' }));

vi.mock('@/lib/hooks/campaigns', async (orig) => ({
    ...(await orig<object>()),
    useCampaignScales: () => [],
    useCampaignRules: () => ({ data: { system: { key: rules.key } } }),
}));

vi.mock('@/lib/hooks/spells', async (orig) => ({
    ...(await orig<object>()),
    useSpellGroups: () => ({ data: [] }),
}));

vi.mock('@/components/ui/select-field', () => ({
    SelectField: ({
        value,
        options = [],
        groups = [],
        allowNone,
        onValueChange,
        ...rest
    }: {
        value: string;
        options?: { value: string; label: string }[];
        groups?: { options: { value: string; label: string }[] }[];
        allowNone?: boolean;
        onValueChange: (v: string) => void;
        'aria-label'?: string;
    }) => (
        <select
            aria-label={rest['aria-label']}
            value={value}
            onChange={(e) => onValueChange(e.target.value)}
        >
            {allowNone && <option value="">—</option>}
            {[...options, ...groups.flatMap((g) => g.options)].map((o, i) => (
                <option key={i} value={o.value} data-testid={o.value} />
            ))}
        </select>
    ),
}));

import { ConditionEditor } from '../editor/ConditionEditor';
import { AbilityEditorProvider } from '../editor/editor-context';
import { EffectCard } from '../flow/EffectCard';
import { SaveSection } from '../sections/SaveSection';
import { TriggerSection } from '../sections/TriggerSection';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import type { Ability, Condition, Effect } from '@/lib/utils/abilities/schema';

enableRealIntl();

afterEach(cleanup);

const NOTE = /These rules have no saving throws/;

const show = async (key: string, node: React.ReactNode) => {
    cleanup();
    rules.key = key;

    await renderWithIntl(
        <AbilityEditorProvider value={{ campaignId: 'c', errorsByPath: {} }}>
            {node}
        </AbilityEditorProvider>,
        {
            locale: 'en',
            namespaces: [
                'common',
                'validation',
                'gameTerms',
                'abilities',
                'abilityRegistry',
                'abilityEditor',
                'spellEditor',
            ],
        }
    );
};

const ability = (over: Partial<Ability> = {}): Ability => ({
    id: 'a',
    name: 'Howl',
    trigger: { event: 'action' },
    effects: [{ kind: 'note', text: 'x' }],
    ...over,
});

const offered = (id: string) => screen.queryAllByTestId(id).length > 0;

const noted = () => screen.queryAllByText(NOTE).length;

describe('the initial save of an ability', () => {
    const section = (over?: Partial<Ability>, onChange = vi.fn()) => (
        <SaveSection ability={ability(over)} path="0" onChange={onChange} />
    );

    const save = { ability: 'wisdom', dc: 13 } as const;

    it('is not offered by a base without saves', async () => {
        await show('wfrp', section());
        expect(screen.queryByLabelText('Saving throw ability')).toBeNull();

        await show('dnd5e', section());
        expect(screen.getByLabelText('Saving throw ability')).toBeTruthy();
        expect(noted()).toBe(0);
    });

    it('stays with a note when it is stored, and can be removed', async () => {
        const onChange = vi.fn();

        await show('wfrp', section({ save }, onChange));
        expect(noted()).toBe(1);

        fireEvent.change(screen.getByLabelText('Saving throw ability'), {
            target: { value: '' },
        });
        expect(onChange.mock.lastCall?.[0]).not.toHaveProperty('save');

        await show('dnd5e', section({ save }));
        expect(noted()).toBe(0);
    });
});

describe('effects that rely on a save', () => {
    const card = (effect: Effect) => (
        <EffectCard
            effect={effect}
            trigger={{ event: 'action' }}
            path="0.effects.0"
            actions={{ onChange: vi.fn(), onRemove: vi.fn() }}
        />
    );

    const field = (name: string) =>
        !!document.querySelector(`label[for="0.effects.0.${name}"]`);

    const condition = (over: object = {}) =>
        ({
            kind: 'applyCondition',
            condition: 'custom:x',
            duration: { rounds: 2 },
            ...over,
        }) as Effect;

    it('kinds, flags, stats and ticks of a save are not offered', async () => {
        const cards: [Effect, string][] = [
            [{ kind: 'heal', amount: 1 }, 'repeatSave'],
            [{ kind: 'flag', flag: 'advantage' } as Effect, 'saveAdvantage'],
            [{ kind: 'flag', flag: 'advantage' } as Effect, 'evasion'],
            [
                { kind: 'modifyStat', stat: 'armor', flat: 1 } as Effect,
                'savingThrow',
            ],
            [
                {
                    kind: 'dot',
                    damagePerRound: 1,
                    duration: { rounds: 2 },
                } as Effect,
                'failedSave',
            ],
        ];

        for (const [effect, id] of cards) {
            await show('dnd5e', card(effect));
            expect(offered(id), id).toBe(true);

            await show('wfrp', card(effect));
            expect(offered(id), id).toBe(false);
            expect(noted()).toBe(0);
        }
    });

    it('a condition does not end by a save, a stored one is named', async () => {
        await show('dnd5e', card(condition()));
        expect([field('saveEnds'), field('cureSave')]).toEqual([true, true]);

        await show('wfrp', card(condition()));
        expect([field('saveEnds'), field('cureSave')]).toEqual([false, false]);
        expect(noted()).toBe(0);

        await show('wfrp', card(condition({ saveEnds: { ability: 'wisdom' } })));
        expect([field('saveEnds'), field('cureSave')]).toEqual([true, false]);
        expect(noted()).toBe(1);
    });

    it('a stored flag stays chosen and is named', async () => {
        await show(
            'wfrp',
            card({
                kind: 'flag',
                flag: 'saveAdvantage',
                abilities: 'all',
            } as Effect)
        );
        expect(offered('saveAdvantage')).toBe(true);
        expect(noted()).toBe(1);
    });
});

describe('triggers and conditions on a save', () => {
    const trigger = (over?: Partial<Ability>) => (
        <TriggerSection
            ability={ability(over)}
            path="0"
            onChange={vi.fn()}
            state={{ open: true, onToggle: vi.fn(), summary: null }}
        />
    );

    const condition = (value: Condition) => (
        <ConditionEditor
            condition={value}
            path="0.condition"
            actions={{ onChange: vi.fn(), onRemove: vi.fn() }}
        />
    );

    it('are not offered, stored ones stay with a note', async () => {
        const stored = {
            trigger: { event: 'saveResolved' },
        } as Partial<Ability>;

        await show('dnd5e', trigger());
        expect(offered('saveResolved')).toBe(true);

        await show('wfrp', trigger());
        expect(offered('saveResolved')).toBe(false);

        await show('wfrp', trigger(stored));
        expect(offered('saveResolved')).toBe(true);
        expect(noted()).toBe(1);

        await show('dnd5e', condition({ type: 'targetDead' }));
        expect(offered('saveResult')).toBe(true);

        await show('wfrp', condition({ type: 'targetDead' }));
        expect(offered('saveResult')).toBe(false);

        await show('wfrp', condition({ type: 'saveResult', result: 'fail' }));
        expect(offered('saveResult')).toBe(true);
        expect(noted()).toBe(1);
    });
});
