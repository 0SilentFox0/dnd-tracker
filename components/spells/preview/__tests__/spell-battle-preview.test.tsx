// @vitest-environment happy-dom

import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const fx = vi.hoisted(() => ({
    value: {
        enabled: true,
        userEnabled: true,
        motionAllowed: true,
        setEnabled: () => {},
    },
}));

const playFx = vi.hoisted(() => vi.fn(() => Promise.resolve()));

vi.mock('@/lib/hooks/battle/fx/useFxEnabled', () => ({
    useFxEnabled: () => fx.value,
}));
vi.mock('@/components/fx/runtime/play', () => ({ playFx }));
vi.mock('@/components/fx/runtime/stage', () => ({
    cancelLayer: vi.fn(),
}));
vi.mock('@/components/fx/auras/AuraCanvas', () => ({
    AuraCanvas: ({ kinds, still }: { kinds: string[]; still?: boolean }) => (
        <span
            data-testid="aura"
            data-kinds={kinds.join(',')}
            data-still={String(!!still)}
        />
    ),
}));
vi.mock('@/components/fx/frames/CanvasFrame', () => ({
    CanvasFrame: () => <span data-testid="hit-frame" />,
}));

import SpellBattlePreviewPanel from '@/components/spells/preview/SpellBattlePreviewPanel';
import type { PreviewSpell } from '@/lib/utils/battle/fx/preview/spell-preview';
import { spellRules } from '@/lib/utils/spells/to-book-spell';
import {
    HEROES,
    packSpell,
    packSpellFx,
} from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';

function spellNamed(name: string): PreviewSpell {
    const { definition, ...spell } = packSpell(
        HEROES.byName('spells', name).slug
    );

    return { ...spell, fx: packSpellFx(name), rules: spellRules(definition) };
}

const plague = spellNamed('Чума');

describe('SpellBattlePreviewPanel', () => {
    afterEach(cleanup);

    beforeEach(() => {
        playFx.mockClear();
        fx.value = {
            enabled: true,
            userEnabled: true,
            motionAllowed: true,
            setEnabled: () => {},
        };
    });

    it('FX off: only the chips line, no arena and no replay', () => {
        fx.value = { ...fx.value, enabled: false, userEnabled: false };
        render(<SpellBattlePreviewPanel spell={plague} />);

        expect(screen.queryByTestId('spell-preview-arena')).toBeNull();
        expect(
            screen.getByText('spells.fx.archetypes.pestilence')
        ).toBeTruthy();
        expect(screen.getByText('spells.fx.elements.poison')).toBeTruthy();
        expect(screen.getByText('spells.fx.auras.plague')).toBeTruthy();
        expect(
            screen.queryByRole('button', { name: /spells.fx.replay/ })
        ).toBeNull();
        expect(playFx).not.toHaveBeenCalled();
    });

    it('plays once on open, then leaves the aura on the target; replay plays again', async () => {
        render(<SpellBattlePreviewPanel spell={plague} />);

        const arena = screen.getByTestId('spell-preview-arena');

        expect(arena.querySelectorAll('[data-fx-participant]')).toHaveLength(2);
        expect(screen.queryByTestId('aura')).toBeNull();
        await act(async () => {});
        expect(playFx).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId('aura').dataset.kinds).toBe('plague');

        fireEvent.click(
            screen.getByRole('button', { name: /spells.fx.replay/ })
        );
        await act(async () => {});
        expect(playFx).toHaveBeenCalledTimes(2);
    });

    it('reduced motion: static aura, no animation', () => {
        fx.value = { ...fx.value, enabled: false, motionAllowed: false };
        render(<SpellBattlePreviewPanel spell={plague} />);

        expect(screen.getByTestId('aura').dataset.still).toBe('true');
        expect(screen.queryByTestId('hit-frame')).toBeNull();
        expect(playFx).not.toHaveBeenCalled();
    });

    it('a self spell shows only the caster', () => {
        render(<SpellBattlePreviewPanel spell={spellNamed('Аватар')} />);

        expect(
            [
                ...screen
                    .getByTestId('spell-preview-arena')
                    .querySelectorAll('[data-fx-participant]'),
            ].map((e) => e.getAttribute('data-fx-participant'))
        ).toEqual(['caster']);
    });
});
