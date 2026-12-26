// @vitest-environment happy-dom

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { useSpellBook } from '@/lib/hooks/battle/spells/useSpellBook';
import type { MapAim, MapPick } from '@/lib/utils/battle/interaction';
import { IN_FOG } from '@/lib/utils/battle/validation/unseen-place';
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

vi.mock('@/lib/hooks/spells', () => ({
    useSpells: () => ({ data: [] }),
    useSpellsByIds: () => ({ data: [spell()] }),
    usePrefetchSpellsByIds: () => undefined,
}));

const MAP = { cols: 10, rows: 10, background: null, opacity: 0.3 };

const put = (p: BattleParticipant, position?: GridPoint) => ({
    ...p,
    battleData: { ...p.battleData, position },
});

interface Case {
    isDM?: boolean;
    map?: typeof MAP | null;
    fog?: FogMode;
    foeAt?: GridPoint;
    offMap?: boolean;
}

const ETHEREAL = [
    { id: 'e', effects: [], offMap: { mode: 'ethereal' } },
] as unknown as BattleParticipant['battleData']['activeEffects'];

function setup(
    system: string,
    { isDM = false, map = MAP, fog = 'vision', foeAt, offMap }: Case
) {
    const { wrapper, value, me, gob } = fakeScene({
        isDM,
        map,
        system,
        knownSpells: ['bolt'],
    });

    const placed = put(me, { x: 3, y: 3 });

    const caster = offMap
        ? {
              ...placed,
              battleData: { ...placed.battleData, activeEffects: ETHEREAL },
          }
        : placed;

    const foe = put(gob, foeAt);

    value.battle = {
        ...value.battle,
        mapState: {
            removedEdges: [],
            doors: {},
            fog: { mode: fog, revealed: [], visionRadius: 3 },
        },
        initiativeOrder: [caster, foe],
    };

    const { result } = renderHook(() => useSpellBook(caster), { wrapper });

    return {
        book: () => result.current,
        foe,
        mapPick: () =>
            vi.mocked(value.intents.setMapPick).mock.lastCall?.[0] as
                | MapPick
                | null
                | undefined,
        mapAim: () =>
            vi.mocked(value.intents.setMapAim).mock.lastCall?.[0] as MapAim,
        aimed(picked: BookSpell) {
            act(() => {
                result.current.actions.open();
                result.current.actions.pick(picked);
            });
            act(() => result.current.actions.toTargets());
        },
    };
}

const FOG_CASES: [string, Case, BookSpell][] = [
    ['a single target', {}, spell()],
    [
        'one of several targets',
        {},
        spell({
            targeting: { kind: 'area', side: 'enemy', maxTargets: 3 },
        } as Partial<BookSpell>),
    ],
    ['a target of a caster off the map', { offMap: true }, spell()],
];

const FREE_CASES: [string, Case][] = [
    ['an enemy in sight', { foeAt: { x: 4, y: 3 } }],
    ['the DM', { isDM: true, foeAt: { x: 4, y: 3 } }],
    ['the DM, enemy without a cell', { isDM: true }],
    ['no map', { map: null }],
    ['the fog is off', { fog: 'off', foeAt: { x: 4, y: 3 } }],
];

describe.each(['dnd5e', 'wfrp'])('%s: the spell picker and the fog', (system) => {
    it.each(FOG_CASES)(
        'the list does not let a player take an enemy in the fog: %s',
        (_name, given, picked) => {
            const { book, foe, aimed } = setup(system, given);

            aimed(picked);
            act(() => book().actions.toggleTarget('gob'));

            expect(book().state.targetIds).toEqual([]);
            expect(book().view.inRange(foe)).toBe(false);
            expect(book().view.unseenPlace(foe)).toEqual(IN_FOG);
        }
    );

    it.each(FREE_CASES)('the list takes the target: %s', (_name, given) => {
        const { book, foe, aimed } = setup(system, given);

        aimed(spell());
        act(() => book().actions.toggleTarget('gob'));

        expect(book().state.targetIds).toEqual(['gob']);
        expect(book().view.unseenPlace(foe)).toBeNull();
    });

    it('the map offers an enemy in sight and takes the click', () => {
        const { book, aimed, mapPick } = setup(system, {
            foeAt: { x: 4, y: 3 },
        });

        aimed(spell());
        expect(mapPick()?.targets).toEqual([{ id: 'gob', reachable: true }]);

        act(() => mapPick()?.onPick('gob'));
        expect(book().state.targetIds).toEqual(['gob']);
    });

    it('the map neither offers an enemy in the fog nor takes its id', () => {
        const { book, aimed, mapPick } = setup(system, {});

        aimed(spell());
        expect(mapPick()?.targets).toEqual([]);

        act(() => mapPick()?.onPick('gob'));
        expect(book().state.targetIds).toEqual([]);
        expect(book().state.step).toBe('targets');
    });

    it('a recommended spell goes to targeting without a target of its own', () => {
        const { book } = setup(system, {});

        act(() => book().actions.openSpell(0, 'bolt'));

        expect(book().state).toMatchObject({ step: 'targets', targetIds: [] });
    });

    it('a template is still aimed at any cell', () => {
        const { book, aimed, mapAim } = setup(system, {});

        aimed(
            spell({
                targeting: {
                    kind: 'template',
                    shape: 'circle',
                    size: 5,
                    side: 'enemy',
                    maxTargets: 10,
                },
            } as Partial<BookSpell>)
        );
        act(() => mapAim().onAim({ x: 8, y: 8 }));

        expect(book().state.aim).toEqual({ x: 8, y: 8 });
        expect(book().state.step).not.toBe('targets');
    });

    it('a spell for all enemies asks for no target', () => {
        const { book, aimed } = setup(system, {});

        aimed(spell({ targeting: { kind: 'allEnemies' } } as Partial<BookSpell>));

        expect(book().state.step).not.toBe('targets');
    });
});
