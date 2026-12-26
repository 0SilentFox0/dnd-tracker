// @vitest-environment happy-dom
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { useSpellBook } from '@/lib/hooks/battle/spells/useSpellBook';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import type { BattleParticipant, SpellGrant } from '@/types/battle';
import type { BookSpell } from '@/types/content/spells';

const hands = {
    id: 'hands',
    name: 'Вогняні долоні',
    level: 1,
    dice: 3,
    dieSides: 6,
    targeting: { kind: 'enemy' },
    resolution: { kind: 'auto' },
} as BookSpell;

vi.mock('@/lib/hooks/spells', () => ({
    useSpells: () => ({ data: [hands] }),
    useSpellsByIds: () => ({ data: [hands] }),
    usePrefetchSpellsByIds: () => undefined,
}));

vi.mock('@/components/battle/use-system-battle-ui', () => ({
    useSystemBattleUi: () => ({}),
}));

import { SpellCastDialog } from '../SpellCastDialog';

enableRealIntl();

afterEach(cleanup);

const POOL = 'pool:feat:initiate';

const initiate: SpellGrant = {
    key: 'feat:initiate',
    spellId: hands.id,
    label: 'Риса: Посвячений у магію',
    via: 'slotOrGrant',
    pool: POOL,
    cost: 1,
};

function openFromQuickBar({ isDM = false, allSpells = false } = {}) {
    const { wrapper, me } = fakeScene({ system: 'dnd5e', isDM });

    const caster = {
        ...me,
        abilities: { ...me.abilities, damageModel: '5e' },
        spellcasting: {
            ...me.spellcasting,
            knownSpells: [hands.id],
            spellSlots: { pact: { level: 1, max: 2, current: 2 } },
            grants: [initiate],
        },
        battleData: {
            ...me.battleData,
            pools: { [POOL]: { label: 'Риса', max: 1, rest: 'long' } },
        },
    } as unknown as BattleParticipant;

    const { result } = renderHook(() => useSpellBook(caster, { allSpells }), {
        wrapper,
    });

    const run = (step: (a: typeof result.current.actions) => void) =>
        act(() => step(result.current.actions));

    run((a) => a.openSpell(1, hands.id));

    let hide = () => {};

    const show = () => {
        hide();
        hide = render(<SpellCastDialog book={result.current} />, {
            wrapper,
        }).unmount;
    };

    const toSummary = () => {
        run((a) => a.toggleTarget('gob'));
        run((a) => a.confirmTargets());
        run((a) => a.aiDamage());
        run((a) => a.toSummary());
        expect(result.current.state.step).toBe('summary');
        show();
    };

    return { result, run, show, toSummary };
}

describe('the cast dialog of a spell known from a feat, with free pact slots', () => {
    it('names the feat charge the cast takes, not a slot', () => {
        const { result, show, toSummary } = openFromQuickBar();

        expect(result.current.state).toMatchObject({ step: 'targets' });
        expect(result.current.state.slotKey).toBeUndefined();
        show();

        const shown = screen.getByRole('combobox').textContent;

        expect(shown).toContain('Посвячений у магію');
        expect(shown).not.toContain('Пакт');

        toSummary();
        expect(screen.getByText(/Посвячений у магію: 1\/1/)).toBeTruthy();
    });

    it('names the slot in the header and in the summary once the player picks it', () => {
        const { run, show, toSummary } = openFromQuickBar();

        run((a) => a.setSource('slot:pact'));
        show();
        expect(screen.getByRole('combobox').textContent).toContain('Пакт');

        toSummary();
        expect(screen.getByText(/Витратить слот: Пакт/)).toBeTruthy();
        expect(screen.queryByText(/Посвячений у магію: 1\/1/)).toBeNull();
    });

    it('a free DM cast names neither the feat nor a slot', () => {
        const { toSummary } = openFromQuickBar({ isDM: true, allSpells: true });

        toSummary();
        expect(screen.queryByRole('combobox')).toBeNull();
        expect(screen.queryByText(/Посвячений у магію: 1\/1/)).toBeNull();
        expect(screen.getByText(/слот не витрачається/)).toBeTruthy();
    });
});
