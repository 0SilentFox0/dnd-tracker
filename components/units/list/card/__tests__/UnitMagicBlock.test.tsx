// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { UnitMagicBlock } from '../UnitMagicBlock';

import type { BookSpell } from '@/types/content/spells';
import type { Unit } from '@/types/content/units';

afterEach(cleanup);

const SPELLS: Record<string, Partial<BookSpell>> = {
    a: { id: 'a', name: 'Fireball', level: 3 },
    b: { id: 'b', name: 'Fire Bolt', level: 0 },
    c: { id: 'c', name: 'Shield', level: 1 },
};

const lookup = (id: string) => SPELLS[id] as BookSpell | undefined;

const caster = (over: Partial<Unit> = {}) =>
    ({
        id: 'u',
        name: 'Mage',
        knownSpells: [],
        spellcasting: {
            ability: 'intelligence',
            dc: 13,
            attackBonus: 5,
            spells: [{ spellId: 'a' }, { spellId: 'b' }, { spellId: 'c' }],
        },
        ...over,
    }) as unknown as Unit;

describe('UnitMagicBlock', () => {
    it('groups by level ascending with cantrips first', () => {
        render(<UnitMagicBlock unit={caster()} lookup={lookup} />);

        const names = screen.getAllByTestId('magic-spell').map(el => el.textContent);

        expect(names).toEqual(['Fire Bolt', 'Shield', 'Fireball']);
    });

    it('skips unresolved ids and renders the rest', () => {
        render(
            <UnitMagicBlock
                unit={caster({
                    spellcasting: { spells: [{ spellId: 'gone' }, { spellId: 'a' }] },
                })}
                lookup={lookup}
            />
        );
        expect(screen.getByText('Fireball')).toBeTruthy();
    });

    it('lists legendary-only spells too', () => {
        render(
            <UnitMagicBlock
                unit={caster({
                    spellcasting: { spells: [{ spellId: 'a', legendaryOnly: true }] },
                })}
                lookup={lookup}
            />
        );
        expect(screen.getByText('Fireball')).toBeTruthy();
    });

    it('includes knownSpells and shows no slot pips without slot data', () => {
        const { container } = render(
            <UnitMagicBlock
                unit={caster({ spellcasting: undefined, knownSpells: ['c'] })}
                lookup={lookup}
            />
        );

        expect(screen.getByText('Shield')).toBeTruthy();
        expect(container.querySelector('[data-slot-pips]')).toBeNull();
    });

    it('shows DC and attack in the header', () => {
        render(<UnitMagicBlock unit={caster()} lookup={lookup} />);
        expect(screen.getByText('13')).toBeTruthy();
        expect(screen.getByText('+5')).toBeTruthy();
    });
});
