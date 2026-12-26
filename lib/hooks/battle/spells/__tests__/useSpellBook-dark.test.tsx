// @vitest-environment happy-dom

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { useSpellBook } from '@/lib/hooks/battle/spells/useSpellBook';
import type { MapAim } from '@/lib/utils/battle/interaction';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';
import type { BookSpell } from '@/types/content/spells';

const cloud = {
    id: 'cloud',
    name: 'Cloud',
    level: 0,
    dice: 1,
    dieSides: 6,
    targeting: {
        kind: 'template',
        shape: 'circle',
        size: 5,
        range: 60,
        side: 'enemy',
        maxTargets: 10,
    },
    resolution: { kind: 'auto' },
} as BookSpell;

vi.mock('@/lib/hooks/spells', () => ({
    useSpells: () => ({ data: [] }),
    useSpellsByIds: () => ({ data: [cloud] }),
    usePrefetchSpellsByIds: () => undefined,
}));

const MAP: BattleMapConfig = {
    cols: 10,
    rows: 10,
    background: null,
    opacity: 0.3,
};

const FOE_AT = { x: 7, y: 3 };

const put = (p: BattleParticipant, position: GridPoint) => ({
    ...p,
    battleData: { ...p.battleData, position },
});

function aimed(map: BattleMapConfig, isDM = false) {
    const { wrapper, value, me, gob } = fakeScene({
        isDM,
        map,
        knownSpells: ['cloud'],
    });

    const caster = put(me, { x: 1, y: 3 });

    value.battle = {
        ...value.battle,
        initiativeOrder: [caster, put(gob, FOE_AT)],
    };

    const { result } = renderHook(() => useSpellBook(caster), { wrapper });

    act(() => result.current.actions.open());
    act(() => result.current.actions.pick(cloud));
    act(() => result.current.actions.toTargets());

    const preview = result.current.view
        .aimPreviewAt(FOE_AT)
        .targets.map((t) => t.participant.basicInfo.id);

    const aim = vi.mocked(value.intents.setMapAim).mock.lastCall?.[0] as MapAim;

    act(() => aim.onAim(FOE_AT));

    const { state, view } = result.current;

    return {
        preview,
        hit: state.targetIds,
        named: view.namedTargets
            .map((p) => p.basicInfo.id)
            .filter((id) => state.targetIds.includes(id)),
    };
}

describe('an area aimed into the dark', () => {
    const dark: BattleMapConfig = { ...MAP, ambientLight: 'darkness' };

    it('hits an enemy nobody sees without naming it', () => {
        expect(aimed(dark)).toEqual({ preview: [], hit: ['gob'], named: [] });
    });

    it.each([
        ['on a bright map', MAP, false],
        ['for the DM', dark, true],
    ])('names everybody %s', (_, map, isDM) => {
        expect(aimed(map, isDM)).toEqual({
            preview: ['gob'],
            hit: ['gob'],
            named: ['gob'],
        });
    });
});
