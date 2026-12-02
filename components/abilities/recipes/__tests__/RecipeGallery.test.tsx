// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { AbilityEditorProvider } from '@/components/abilities/editor/editor-context';
import { RecipeGallery } from '@/components/abilities/recipes/RecipeGallery';
import { RECIPES } from '@/lib/utils/abilities/templates';
import { RULE_SYSTEM_REGISTRY } from '@/lib/utils/rules/systems';

const ruleState = vi.hoisted(() => ({ key: null as null | 'dnd5e' | 'wfrp' }));

vi.mock('@/lib/hooks/systems/useRuleSystem', () => ({
    useRuleSystem: () =>
        ruleState.key
            ? {
                  key: ruleState.key,
                  system: RULE_SYSTEM_REGISTRY[ruleState.key],
                  ready: true,
              }
            : { key: undefined, system: undefined, ready: false },
}));

vi.mock('@/lib/api/abilities', () => ({
    getAbilitySources: vi.fn(async () => ({ sources: [] })),
    getOwnerAbilities: vi.fn(async () => ({ abilities: [] })),
}));

Object.assign(Element.prototype, {
    hasPointerCapture: () => false,
    releasePointerCapture: () => {},
    scrollIntoView: () => {},
});

const label = (id: string) => `abilityEditor.templates.${id}.label`;

function renderGallery(props: {
    scope: 'ability' | 'spell';
    onPick: (v: never) => void;
    onOpenChange?: (o: boolean) => void;
    onOuterSubmit?: () => void;
}) {
    const view = (open: boolean) => (
        <form onSubmit={props.onOuterSubmit}>
            <QueryClientProvider client={new QueryClient()}>
                <AbilityEditorProvider
                    value={{ campaignId: 'c1', errorsByPath: {} }}
                >
                    <RecipeGallery
                        open={open}
                        onOpenChange={props.onOpenChange ?? (() => {})}
                        {...(props as object as {
                            scope: 'ability';
                            onPick: () => void;
                        })}
                    />
                </AbilityEditorProvider>
            </QueryClientProvider>
        </form>
    );

    const r = render(view(true));

    return { ...r, rerenderOpen: (o: boolean) => r.rerender(view(o)) };
}

describe('RecipeGallery', () => {
    afterEach(() => {
        cleanup();
        ruleState.key = null;
    });

    it('category chips filter the cards, All restores', () => {
        renderGallery({ scope: 'ability', onPick: vi.fn() });

        const all = RECIPES.filter((r) => r.scopes.includes('ability'));

        expect(
            screen.getAllByText(/abilityEditor\.templates\..+\.label/)
        ).toHaveLength(all.length);

        fireEvent.click(
            screen.getByRole('button', {
                name: 'abilityEditor.templates.categories.defense',
            })
        );

        const defense = all.filter((r) => r.category === 'defense');

        expect(
            screen.getAllByText(/abilityEditor\.templates\..+\.label/)
        ).toHaveLength(defense.length);
        expect(
            screen.queryByText(
                label(all.find((r) => r.category !== 'defense')?.id ?? '')
            )
        ).toBeNull();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'abilities.templates.allCategories',
            })
        );
        expect(
            screen.getAllByText(/abilityEditor\.templates\..+\.label/)
        ).toHaveLength(all.length);
    });

    it('cards show label, hint and preview', () => {
        renderGallery({ scope: 'ability', onPick: vi.fn() });

        expect(screen.getByText(label('survive'))).toBeInTheDocument();
        expect(
            screen.getByText('abilityEditor.templates.survive.hint')
        ).toBeInTheDocument();
        expect(document.querySelector('[data-part]')).not.toBeNull();
    });

    it('recipe without params creates at once and closes', () => {
        const onPick = vi.fn();

        const onOpenChange = vi.fn();

        renderGallery({ scope: 'ability', onPick, onOpenChange });
        fireEvent.click(screen.getByText(label('survive')));

        expect(onPick).toHaveBeenCalledTimes(1);
        expect(onPick.mock.calls[0][0]).toHaveLength(1);
        expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('parameter form validates dice and passes the values', () => {
        const onPick = vi.fn();

        renderGallery({ scope: 'ability', onPick });
        fireEvent.click(screen.getByText(label('bonusAction')));

        expect(
            screen.getByLabelText('abilities.templates.nameLabel')
        ).toHaveValue('abilityEditor.templates.bonusAction.defaultName');

        const create = screen.getByRole('button', {
            name: 'abilities.templates.create',
        });

        fireEvent.change(
            screen.getByLabelText(
                'abilityEditor.templates.bonusAction.params.dice'
            ),
            { target: { value: '2d' } }
        );
        expect(create).toBeDisabled();
        expect(screen.getByTestId('recipe-errors')).toHaveTextContent(
            'abilities.validation.diceFormat'
        );

        fireEvent.change(
            screen.getByLabelText(
                'abilityEditor.templates.bonusAction.params.dice'
            ),
            { target: { value: '2d6' } }
        );
        expect(create).toBeEnabled();

        fireEvent.click(create);

        expect(JSON.stringify(onPick.mock.calls[0][0])).toContain('2d6');
    });

    it('from scratch gives an empty passive ability', () => {
        const onPick = vi.fn();

        renderGallery({ scope: 'ability', onPick });
        fireEvent.click(screen.getByText('abilities.templates.scratch'));

        expect(onPick.mock.calls[0][0][0]).toMatchObject({
            trigger: { event: 'passive' },
        });
    });

    it('copy from opens the source picker', () => {
        renderGallery({ scope: 'ability', onPick: vi.fn() });
        fireEvent.click(screen.getByText('abilities.templates.copyFrom'));

        expect(
            screen.getByText('abilities.templates.copyTitle')
        ).toBeInTheDocument();
        expect(
            screen.getByPlaceholderText('abilities.copy.search')
        ).toBeInTheDocument();
    });

    it('spell scope: only spell recipes, no scratch or copy, picks effects', () => {
        const onPick = vi.fn();

        renderGallery({ scope: 'spell', onPick });

        const spell = RECIPES.filter((r) => r.scopes.includes('spell'));

        expect(
            screen.getAllByText(/abilityEditor\.templates\..+\.label/)
        ).toHaveLength(spell.length);
        expect(screen.queryByText('abilities.templates.scratch')).toBeNull();
        expect(screen.queryByText('abilities.templates.copyFrom')).toBeNull();

        fireEvent.click(
            screen.getByText(
                label(spell.find((r) => r.params.length === 0)?.id ?? '')
            )
        );

        expect(onPick.mock.calls[0][0]).toMatchObject({
            effects: expect.any(Array),
        });
    });

    it('close resets category and parameter step', () => {
        const onOpenChange = vi.fn();

        renderGallery({ scope: 'ability', onPick: vi.fn(), onOpenChange });
        fireEvent.click(
            screen.getByRole('button', {
                name: 'abilityEditor.templates.categories.support',
            })
        );
        fireEvent.click(
            screen.getAllByText(/abilityEditor\.templates\..+\.label/)[0]
        );
        fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

        expect(onOpenChange).toHaveBeenCalledWith(false);

        cleanup();
        renderGallery({ scope: 'ability', onPick: vi.fn() });

        expect(
            screen.getByText('abilities.templates.scratch')
        ).toBeInTheDocument();
    });

    it('does not leak the recipe form submit to an enclosing form', () => {
        const outer = vi.fn();

        const onPick = vi.fn();

        renderGallery({ scope: 'ability', onPick, onOuterSubmit: outer });
        fireEvent.click(screen.getByText(label('bonusAction')));
        fireEvent.submit(
            screen.getByLabelText(
                'abilityEditor.templates.bonusAction.params.dice'
            )
        );

        expect(onPick).toHaveBeenCalledTimes(1);
        expect(outer).not.toHaveBeenCalled();
    });

    it('does not leak the Create click submit to an enclosing form', () => {
        const outer = vi.fn();

        renderGallery({
            scope: 'ability',
            onPick: vi.fn(),
            onOuterSubmit: outer,
        });
        fireEvent.click(screen.getByText(label('bonusAction')));
        fireEvent.click(
            screen.getByRole('button', { name: 'abilities.templates.create' })
        );

        expect(outer).not.toHaveBeenCalled();
    });

    it('shows non-dice build issues at form level and disables Create', () => {
        renderGallery({ scope: 'ability', onPick: vi.fn() });
        fireEvent.click(screen.getByText(label('bonusAction')));
        fireEvent.change(
            screen.getByLabelText('abilities.templates.nameLabel'),
            { target: { value: '' } }
        );

        expect(
            screen.getByRole('button', { name: 'abilities.templates.create' })
        ).toBeDisabled();
        expect(screen.getByTestId('recipe-form-errors').textContent).not.toBe(
            ''
        );
        expect(screen.queryByTestId('recipe-errors')).toBeNull();
    });

    it('clamps a number field on blur', () => {
        renderGallery({ scope: 'ability', onPick: vi.fn() });
        fireEvent.click(
            screen.getByText(
                label(
                    RECIPES.find(
                        (r) =>
                            r.scopes.includes('ability') &&
                            r.params.some((p) => p.key === 'rounds')
                    )?.id ?? ''
                )
            )
        );

        const input = screen.getByLabelText(/params\.rounds$/);

        fireEvent.change(input, { target: { value: '999' } });
        expect(input).toHaveValue(999);
        fireEvent.blur(input);
        expect(input).toHaveValue(10);
    });

    it('Back resets edits when re-picking the same or another recipe', () => {
        renderGallery({ scope: 'ability', onPick: vi.fn() });
        fireEvent.click(screen.getByText(label('bonusAction')));

        const dice = () =>
            screen.getByLabelText(
                'abilityEditor.templates.bonusAction.params.dice'
            );

        const initial = (dice() as HTMLInputElement).value;

        fireEvent.change(dice(), { target: { value: '9d9' } });
        fireEvent.click(
            screen.getByRole('button', { name: 'abilities.templates.back' })
        );
        fireEvent.click(screen.getByText(label('bonusAction')));

        expect(dice()).toHaveValue(initial);

        fireEvent.change(dice(), { target: { value: '9d9' } });
        fireEvent.click(
            screen.getByRole('button', { name: 'abilities.templates.back' })
        );
        fireEvent.click(screen.getByText(label('stats')));
        fireEvent.click(
            screen.getByRole('button', { name: 'abilities.templates.back' })
        );
        fireEvent.click(screen.getByText(label('bonusAction')));

        expect(dice()).toHaveValue(initial);
    });

    describe('trait recipes', () => {
        const traitLabel = (id: string) => `wfrpTraits.recipes.${id}.label`;

        it('wfrp: traits tab and cards, ward form delivers the effect', () => {
            ruleState.key = 'wfrp';

            const onPick = vi.fn();

            renderGallery({ scope: 'ability', onPick });
            fireEvent.click(
                screen.getByRole('button', {
                    name: 'abilityEditor.templates.categories.traits',
                })
            );

            expect(screen.getByText(traitLabel('armour'))).toBeInTheDocument();

            fireEvent.click(screen.getByText(traitLabel('ward')));

            expect(
                screen.getByLabelText('wfrpTraits.recipes.ward.params.value')
            ).toHaveValue(9);

            fireEvent.click(
                screen.getByRole('button', {
                    name: 'abilities.templates.create',
                })
            );

            expect(onPick.mock.calls[0][0][0]).toMatchObject({
                trigger: { event: 'passive' },
                effects: [{ kind: 'wfrpWard', value: 9 }],
            });
        });

        it('dnd5e: no traits tab or cards', () => {
            ruleState.key = 'dnd5e';
            renderGallery({ scope: 'ability', onPick: vi.fn() });

            expect(
                screen.queryByRole('button', {
                    name: 'abilityEditor.templates.categories.traits',
                })
            ).toBeNull();
            expect(screen.queryByText(traitLabel('ward'))).toBeNull();
            expect(screen.getByText(label('survive'))).toBeInTheDocument();
        });

        it('not ready: renders without traits', () => {
            renderGallery({ scope: 'ability', onPick: vi.fn() });

            expect(screen.queryByText(traitLabel('ward'))).toBeNull();
            expect(screen.getByText(label('survive'))).toBeInTheDocument();
        });
    });
});
