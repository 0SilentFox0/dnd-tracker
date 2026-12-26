// @vitest-environment happy-dom
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { SpellFormBasicFields } from '@/components/spells/form/fields/SpellFormBasicFields';
import { SpellFormPowerFields } from '@/components/spells/form/fields/SpellFormPowerFields';
import {
    getDefaultSpellFormData,
    resolutionKeysOf,
    spellCostKeysOf,
    type SpellFormData,
} from '@/components/spells/form/spell-form-defaults';
import type { SpellMagicFieldsProps } from '@/components/systems/types';
import { useSpellFormState } from '@/lib/hooks/spells/useSpellFormState';
import { formToPayload } from '@/lib/utils/spells/model/form';
import { SpellMagicFields } from '@/systems/wfrpmagic/ui/spells/SpellMagicFields';
import type { Spell } from '@/types/content/spells';

Object.assign(Element.prototype, {
    hasPointerCapture: () => false,
    releasePointerCapture: () => {},
    scrollIntoView: () => {},
});

const conditions = [
    {
        key: 'stunned',
        maxLevel: null,
        endTest: null,
        timed: true,
        label: 'cond.stunned',
    },
    {
        key: 'bleeding',
        maxLevel: 5,
        endTest: null,
        timed: true,
        label: 'cond.bleeding',
    },
];

const client = new QueryClient();

const seen: SpellFormData[] = [];

const last = () => seen[seen.length - 1];

function Harness({
    initial,
    children,
}: {
    initial: SpellFormData;
    children: (
        p: {
            formData: SpellFormData;
            setFormData: (d: SpellFormData) => void;
        },
        normalise: SpellMagicFieldsProps['normalise']
    ) => React.ReactNode;
}) {
    const [data, setData] = useState(initial);

    const setFormData = (next: SpellFormData) => {
        seen.push(next);
        setData(next);
    };

    return (
        <QueryClientProvider client={client}>
            {children({ formData: data, setFormData }, (fit) =>
                setFormData(fit(data))
            )}
        </QueryClientProvider>
    );
}

afterEach(() => {
    cleanup();
    seen.length = 0;
});

describe('SpellMagicFields', () => {
    it('initialises magic defaults and forces auto resolution', () => {
        render(
            <Harness
                initial={{
                    ...getDefaultSpellFormData(),
                    resolution: { kind: 'attack' },
                }}
            >
                {(p, normalise) => (
                    <SpellMagicFields
                        {...p}
                        conditions={conditions}
                        normalise={normalise}
                    />
                )}
            </Harness>
        );

        expect(last().casting?.magic).toEqual({
            cn: 0,
            kind: 'arcane',
            overcast: null,
        });
        expect(last().resolution).toEqual({ kind: 'auto' });
    });

    it('commits CN into casting.magic', () => {
        render(
            <Harness initial={getDefaultSpellFormData()}>
                {(p, normalise) => (
                    <SpellMagicFields
                        {...p}
                        conditions={conditions}
                        normalise={normalise}
                    />
                )}
            </Harness>
        );

        const input = screen.getByLabelText('wfrpMagicEditor.cn');

        fireEvent.change(input, { target: { value: '7' } });
        fireEvent.blur(input);

        expect(last().casting?.magic?.cn).toBe(7);
    });

    it('toggles the missile and slBonus flags and drops them when cleared', () => {
        render(
            <Harness initial={getDefaultSpellFormData()}>
                {(p, normalise) => (
                    <SpellMagicFields
                        {...p}
                        conditions={conditions}
                        normalise={normalise}
                    />
                )}
            </Harness>
        );

        fireEvent.click(
            screen.getByRole('checkbox', {
                name: 'wfrpMagicEditor.missile',
            })
        );
        fireEvent.click(
            screen.getByRole('checkbox', {
                name: 'wfrpMagicEditor.slBonus',
            })
        );

        expect(last().casting?.magic).toMatchObject({
            missile: true,
            slBonus: true,
        });

        fireEvent.click(
            screen.getByRole('checkbox', {
                name: 'wfrpMagicEditor.missile',
            })
        );

        expect(last().casting?.magic?.missile).toBeUndefined();
    });

    it('toggles the Undead target tag in the targeting filter and drops an empty filter', () => {
        render(
            <Harness initial={getDefaultSpellFormData()}>
                {(p, normalise) => (
                    <SpellMagicFields
                        {...p}
                        conditions={conditions}
                        normalise={normalise}
                    />
                )}
            </Harness>
        );

        const box = () =>
            screen.getByRole('checkbox', {
                name: 'wfrpMagicEditor.targetTag_undead',
            });

        fireEvent.click(box());

        expect(last().targeting).toMatchObject({
            filter: { tags: ['undead'] },
        });

        fireEvent.click(box());

        expect(last().targeting).not.toHaveProperty('filter.tags');
        expect(last().targeting.kind).toBe('enemy');
    });

    it('magic power tab offers auto and system test resolution', () => {
        render(
            <Harness initial={getDefaultSpellFormData()}>
                {(p, normalise) => (
                    <SpellFormPowerFields
                        {...p}
                        magic={{
                            conditions,
                            Fields: SpellMagicFields,
                            normalise,
                        }}
                    />
                )}
            </Harness>
        );

        expect(screen.getByLabelText('wfrpMagicEditor.cn')).toBeTruthy();
        expect(
            screen.getByRole('combobox', { name: 'spellEditor.power.check' })
        ).toHaveTextContent('spellEditor.power.resolution.auto');

        const all = () => true;

        expect(resolutionKeysOf(true, 'auto', all)).toEqual([
            'auto',
            'systemTest',
        ]);
        expect(resolutionKeysOf(false, 'auto', all)).toEqual([
            'auto',
            'save',
            'attack',
        ]);
    });

    it('d20 power tab has no magic block', () => {
        render(
            <Harness initial={getDefaultSpellFormData()}>
                {(p) => <SpellFormPowerFields {...p} />}
            </Harness>
        );

        expect(screen.queryByLabelText('wfrpMagicEditor.cn')).toBeNull();
        expect(screen.queryByLabelText('wfrpMagicEditor.cn')).toBeNull();
    });

    it('magic hides the level select and the long cost; d20 keeps both', () => {
        render(
            <Harness initial={getDefaultSpellFormData()}>
                {(p) => <SpellFormBasicFields {...p} spellGroups={[]} magic />}
            </Harness>
        );
        expect(screen.queryByText('spellEditor.basic.level')).toBeNull();
        expect(spellCostKeysOf(true)).not.toContain('long');

        cleanup();
        render(
            <Harness initial={getDefaultSpellFormData()}>
                {(p) => <SpellFormBasicFields {...p} spellGroups={[]} />}
            </Harness>
        );
        expect(screen.getByText('spellEditor.basic.level')).toBeTruthy();
        expect(spellCostKeysOf(false)).toContain('long');
    });

    it('adds a second attribute row (array) and removes back to one (object)', () => {
        render(
            <Harness initial={getDefaultSpellFormData()}>
                {(p, normalise) => (
                    <SpellMagicFields
                        {...p}
                        conditions={conditions}
                        normalise={normalise}
                    />
                )}
            </Harness>
        );

        const add = () =>
            fireEvent.click(
                screen.getByRole('button', {
                    name: 'wfrpMagicEditor.attributeAdd',
                })
            );

        add();

        expect(last().casting?.magic?.attribute).toEqual({
            condition: 'stunned',
        });

        add();

        expect(last().casting?.magic?.attribute).toEqual([
            { condition: 'stunned' },
            { condition: 'bleeding' },
        ]);

        fireEvent.click(
            screen.getAllByRole('button', {
                name: 'wfrpMagicEditor.attributeRemove',
            })[1]
        );

        expect(last().casting?.magic?.attribute).toEqual({
            condition: 'stunned',
        });

        fireEvent.click(
            screen.getByRole('button', {
                name: 'wfrpMagicEditor.attributeRemove',
            })
        );

        expect(last().casting?.magic?.attribute).toBeUndefined();
    });

    it('sets the advanced lock and breakOnDamage switches', () => {
        render(
            <Harness initial={getDefaultSpellFormData()}>
                {(p, normalise) => (
                    <SpellMagicFields
                        {...p}
                        conditions={conditions}
                        normalise={normalise}
                    />
                )}
            </Harness>
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'wfrpMagicEditor.attributeAdd',
            })
        );

        fireEvent.click(screen.getByText('wfrpMagicEditor.attributeAdvanced'));

        fireEvent.click(
            screen.getByRole('switch', {
                name: 'wfrpMagicEditor.attributeLock',
            })
        );
        fireEvent.click(
            screen.getByRole('switch', {
                name: 'wfrpMagicEditor.attributeBreakOnDamage',
            })
        );

        expect(last().casting?.magic?.attribute).toEqual({
            condition: 'stunned',
            lock: true,
            breakOnDamage: true,
        });
    });
});

describe('SpellMagicFields in the form of a spell', () => {
    const stored = (over: Partial<Spell>) =>
        ({
            ...formToPayload({ ...getDefaultSpellFormData(), name: 'Bolt' }),
            id: 's1',
            ...over,
        }) as Spell;

    function Form({ spell }: { spell?: Spell }) {
        const form = useSpellFormState(spell);

        return (
            <>
                <output>{form.dirty ? 'dirty' : 'clean'}</output>
                <p>{form.data.name}</p>
                <SpellMagicFields
                    formData={form.data}
                    setFormData={form.set}
                    normalise={form.normalise}
                    conditions={conditions}
                />
            </>
        );
    }

    const state = () => screen.getByRole('status').textContent;

    it('an untouched new spell has no unsaved changes, an edited one has', () => {
        render(<Form />);

        expect(state()).toBe('clean');

        fireEvent.click(
            screen.getByRole('checkbox', { name: 'wfrpMagicEditor.missile' })
        );

        expect(state()).toBe('dirty');
    });

    it('a stored spell without magic opens clean and still follows the server', () => {
        const { rerender } = render(
            <Form spell={stored({ cost: 'long', resolution: { kind: 'attack' } })} />
        );

        expect(state()).toBe('clean');

        rerender(<Form spell={stored({ name: 'Ice' })} />);

        expect(screen.getByText('Ice')).toBeTruthy();
        expect(state()).toBe('clean');
    });
});
