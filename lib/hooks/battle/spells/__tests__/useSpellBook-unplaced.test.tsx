// @vitest-environment happy-dom

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { useSpellBook } from '@/lib/hooks/battle/spells/useSpellBook';
import type { MapPick } from '@/lib/utils/battle/interaction';
import type { BattleParticipant } from '@/types/battle';
import type { FogMode, GridPoint } from '@/types/battle/grid';
import type { BookSpell } from '@/types/content/spells';

const spell = (over: Partial<BookSpell> = {}) =>
    ({
        id: 'bolt',
        name: 'Bolt',
        level: 0,
        dice: 1,
        dieSides: 6,
        targeting: { kind: 'enemy' },
        resolution: { kind: 'auto' },
        ...over,
    }) as BookSpell;

const targeting = (value: object) =>
    spell({ targeting: value } as Partial<BookSpell>);

vi.mock('@/lib/hooks/spells', () => ({
    useSpells: () => ({ data: [] }),
    useSpellsByIds: () => ({ data: [spell()] }),
    usePrefetchSpellsByIds: () => undefined,
}));

const MAP = { cols: 10, rows: 10, background: null, opacity: 0.3 };

const INVISIBLE = [
    { id: 'inv', name: 'x', effects: [{ type: 'invisible', value: 1 }] },
] as unknown as BattleParticipant['battleData']['activeEffects'];

const BANISHED = [
    { id: 'ban', name: 'x', effects: [], offMap: { mode: 'banished' } },
] as unknown as BattleParticipant['battleData']['activeEffects'];

const put = (
    p: BattleParticipant,
    position?: GridPoint,
    activeEffects: BattleParticipant['battleData']['activeEffects'] = []
) => ({ ...p, battleData: { ...p.battleData, position, activeEffects } });

interface Case {
    isDM?: boolean;
    fog?: FogMode;
    foeAt?: GridPoint;
    foeEffects?: BattleParticipant['battleData']['activeEffects'];
    allyEffects?: BattleParticipant['battleData']['activeEffects'];
}

function setup(
    system: string,
    { isDM = false, fog = 'off', foeAt, foeEffects, allyEffects }: Case
) {
    const { wrapper, value, me, gob, ally } = fakeScene({
        isDM,
        map: MAP,
        system,
        knownSpells: ['bolt'],
    });

    const caster = put(me, { x: 3, y: 3 });

    value.battle = {
        ...value.battle,
        mapState: {
            removedEdges: [],
            doors: {},
            fog: { mode: fog, revealed: [], visionRadius: 3 },
        },
        initiativeOrder: [
            caster,
            put(gob, foeAt, foeEffects),
            put(ally, { x: 4, y: 4 }, allyEffects),
        ],
    };

    const { result } = renderHook(() => useSpellBook(caster), { wrapper });

    return {
        book: () => result.current,
        unplaced: () =>
            result.current.view.unplaced.map((p) => p.basicInfo.id),
        mapPick: () =>
            vi.mocked(value.intents.setMapPick).mock.lastCall?.[0] as
                | MapPick
                | null
                | undefined,
        aimed(picked: BookSpell = spell()) {
            act(() => {
                result.current.actions.open();
                result.current.actions.pick(picked);
            });
            act(() => result.current.actions.toTargets());
        },
    };
}

const OFFERED: [string, Case][] = [
    ['an invisible enemy', { foeEffects: INVISIBLE }],
    ['an invisible enemy in the fog', { fog: 'vision', foeEffects: INVISIBLE }],
    ['an enemy that found no room', {}],
    ['the DM, an enemy that found no room', { isDM: true }],
];

const HIDDEN: [string, Case][] = [
    ['an enemy in the fog', { fog: 'vision' }],
    ['an enemy with a token', { foeAt: { x: 5, y: 3 } }],
    ['a banished enemy', { foeEffects: BANISHED }],
];

describe.each(['dnd5e', 'wfrp'])('%s: a target without a token', (system) => {
    it.each(OFFERED)('is offered by name and taken: %s', (_name, given) => {
        const { book, unplaced, mapPick, aimed } = setup(system, given);

        aimed();

        expect(book().view.mapTargeting).toBe(true);
        expect(unplaced()).toEqual(['gob']);
        expect(mapPick()?.targets).toEqual([{ id: 'gob', reachable: true }]);

        act(() => book().actions.pickTarget('gob'));

        expect(book().state.targetIds).toEqual(['gob']);
        expect(book().state.step).not.toBe('targets');
    });

    it.each(HIDDEN)('is not listed: %s', (_name, given) => {
        const { unplaced, aimed } = setup(system, given);

        aimed();

        expect(unplaced()).toEqual([]);
    });

    it('an enemy in the fog is not taken by its id', () => {
        const { book, aimed } = setup(system, { fog: 'vision' });

        aimed();
        act(() => book().actions.pickTarget('gob'));

        expect(book().state.targetIds).toEqual([]);
    });

    it('an invisible ally of another player is offered by name', () => {
        const { unplaced, aimed } = setup(system, { allyEffects: INVISIBLE });

        aimed(targeting({ kind: 'ally' }));

        expect(unplaced()).toEqual(['ally']);
    });

    it('several targets: the name stays in the list and is let go by the second click', () => {
        const { book, unplaced, aimed } = setup(system, {
            foeEffects: INVISIBLE,
        });

        aimed(targeting({ kind: 'area', side: 'enemy', maxTargets: 3 }));
        act(() => book().actions.pickTarget('gob'));

        expect(book().state).toMatchObject({
            step: 'targets',
            targetIds: ['gob'],
        });
        expect(unplaced()).toEqual(['gob']);

        act(() => book().actions.pickTarget('gob'));
        expect(book().state.targetIds).toEqual([]);
    });

    it('an area still wants a cell', () => {
        const { unplaced, aimed } = setup(system, { foeEffects: INVISIBLE });

        aimed(
            targeting({
                kind: 'template',
                shape: 'circle',
                size: 5,
                side: 'enemy',
                maxTargets: 10,
            })
        );

        expect(unplaced()).toEqual([]);
    });
});
