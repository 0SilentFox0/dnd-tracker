// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SystemSection } from '../sections/SystemSection';

import '@/components/ui/__tests__/match-media';
import type { RulesFormState, useCampaignModules } from '@/lib/hooks/campaigns';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    type ModuleToggle,
    moduleToggles,
} from '@/lib/utils/rules/systems/catalog';

const set = vi.fn();

const apply = vi.fn();

const formOf = (system: { key: string; modules?: string[] }) =>
    ({
        campaignId: 'c1',
        data: { ...DEFAULT_RULES, system },
        set,
    }) as unknown as RulesFormState;

const modulesOf = (
    toggles: ModuleToggle[],
    isPending = false
): ReturnType<typeof useCampaignModules> => ({
    toggles,
    apply,
    isPending,
});

const forSystem = (system: { key: string; modules?: string[] }) => ({
    system,
    modules: modulesOf(moduleToggles(system)),
});

const switchOf = (id: string) =>
    document.getElementById(`rules-module-${id}`) as HTMLElement;

const renderWith = (
    { system, modules }: ReturnType<typeof forSystem>,
    options: { locked?: boolean; dirty?: boolean } = {}
) =>
    render(
        <SystemSection
            form={formOf(system)}
            locked={options.locked ?? false}
            modules={modules}
            dirty={options.dirty ?? false}
        />
    );

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('SystemSection', () => {
    it('offers the three selectable keys (no bare d20) and reports a change', () => {
        renderWith(forSystem({ key: 'homm' }));

        const trigger = screen.getByRole('combobox', {
            name: 'rules.system.label',
        });

        expect(trigger).not.toBeDisabled();

        fireEvent.click(trigger);

        expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(
            [
                'gameTerms.ruleSystem.dnd5e',
                'gameTerms.ruleSystem.homm',
                'gameTerms.ruleSystem.wfrp',
            ]
        );

        fireEvent.click(
            screen.getByRole('option', { name: 'gameTerms.ruleSystem.wfrp' })
        );

        expect(set).toHaveBeenCalledWith('system', { key: 'wfrp' });
    });

    it('keeps the current bare d20 key in the list so the select shows it', () => {
        renderWith(forSystem({ key: 'd20' }));

        fireEvent.click(
            screen.getByRole('combobox', { name: 'rules.system.label' })
        );

        expect(
            screen.getAllByRole('option').map((o) => o.textContent)
        ).toContain('gameTerms.ruleSystem.d20');
    });

    it('locked disables the select and shows the hint', () => {
        renderWith(forSystem({ key: 'homm' }), { locked: true });

        expect(
            screen.getByRole('combobox', { name: 'rules.system.label' })
        ).toBeDisabled();
        expect(screen.getByText('rules.system.lockedHint')).toBeTruthy();
    });
});

describe('SystemSection module switches', () => {
    it('homm: ten switches, all on', () => {
        renderWith(forSystem({ key: 'homm' }));

        const switches = screen.getAllByRole('switch');

        expect(switches).toHaveLength(10);
        expect(
            switches.every((s) => s.getAttribute('aria-checked') === 'true')
        ).toBe(true);
    });

    it('d20: ten switches, all off and enabled', () => {
        renderWith(forSystem({ key: 'd20' }));

        const switches = screen.getAllByRole('switch');

        expect(switches).toHaveLength(10);
        expect(
            switches.every(
                (s) =>
                    s.getAttribute('aria-checked') === 'false' &&
                    !s.hasAttribute('disabled')
            )
        ).toBe(true);
    });

    it('dnd5e: the five d20 modules are on, the rest off', () => {
        renderWith(forSystem({ key: 'dnd5e' }));

        const on = screen
            .getAllByRole('switch')
            .filter((s) => s.getAttribute('aria-checked') === 'true');

        expect(on).toHaveLength(5);
    });

    it('wfrp: its builtin modules are on until the campaign switches one off', () => {
        renderWith(forSystem({ key: 'wfrp' }));

        expect(
            screen
                .getAllByRole('switch')
                .every((s) => s.getAttribute('aria-checked') === 'true')
        ).toBe(true);

        cleanup();
        renderWith(forSystem({ key: 'wfrp', modules: ['-wfrpdowntime'] }));

        expect(switchOf('wfrpdowntime').getAttribute('aria-checked')).toBe(
            'false'
        );
    });

    it('unsaved changes disable every switch and show the hint', () => {
        renderWith(forSystem({ key: 'dnd5e' }), { dirty: true });

        expect(screen.getByText('rules.system.modules.dirtyHint')).toBeTruthy();
        expect(
            screen
                .getAllByRole('switch')
                .every((s) => s.hasAttribute('disabled'))
        ).toBe(true);
    });

    it('toggles edit a local draft and apply sends it once', () => {
        renderWith(forSystem({ key: 'd20' }));

        fireEvent.click(switchOf('morale'));

        expect(apply).not.toHaveBeenCalled();

        fireEvent.click(screen.getByText('rules.system.wizard.next'));

        expect(screen.getByTestId('module-summary').textContent).toContain(
            'gameTerms.module.morale.name'
        );

        fireEvent.click(screen.getByText('rules.system.wizard.apply'));

        expect(apply).toHaveBeenCalledWith({
            key: 'd20',
            modules: ['morale'],
        });
    });

    it('review stays disabled until something changes', () => {
        renderWith(forSystem({ key: 'd20' }));

        expect(
            screen.getByText('rules.system.wizard.next').closest('button')
        ).toBeDisabled();
    });

    it('marks modules that change heroes', () => {
        renderWith(forSystem({ key: 'd20' }));

        expect(
            screen.getAllByText('rules.system.modules.setupBadge')
        ).toHaveLength(2);
    });
});
