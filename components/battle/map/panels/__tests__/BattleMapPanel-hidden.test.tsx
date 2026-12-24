// @vitest-environment happy-dom
import { act, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BattleMapPanel } from '../BattleMapPanel';

import '@/lib/test/install-systems';
import { BattleMap } from '@/components/battle/map';
import { TooltipProvider } from '@/components/ui/tooltip';
import { revealToken } from '@/lib/hooks/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    BattleMapState,
    MapLight,
} from '@/types/battle-grid';

vi.mock('@/components/battle/use-system-battle-ui', () => ({
    useSystemBattleUi: () => ({}),
    useSystemFx: () => undefined,
}));

enableRealIntl();

vi.stubGlobal(
    'ResizeObserver',
    class {
        constructor(
            private cb: (
                e: { contentRect: { width: number; height: number } }[]
            ) => void
        ) {}
        observe() {
            this.cb([{ contentRect: { width: 1200, height: 900 } }]);
        }
        disconnect() {}
        unobserve() {}
    }
);

beforeEach(() => void vi.useFakeTimers());

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    localStorage.clear();
});

const COVERS: BattleMapConfig = {
    cols: 60,
    rows: 20,
    background: null,
    opacity: 0.3,
};

const HUGE: BattleMapConfig = { ...COVERS, cols: 100, rows: 100 };

const FOE_AT = { x: 57, y: 17 };

const lamp: MapLight = {
    ...FOE_AT,
    radius: 3,
    color: '#ffffff',
    intensity: 1,
    flicker: 0,
};

const INVISIBLE = [
    {
        id: 'inv',
        name: 'Invisible',
        type: 'condition',
        duration: 3,
        appliedAt: { round: 1, timestamp: new Date(0) },
        effects: [{ type: 'invisible', value: 1 }],
    },
] as unknown as BattleParticipant['battleData']['activeEffects'];

const FOG: BattleMapState = {
    removedEdges: [],
    doors: {},
    fog: { mode: 'vision', revealed: [], visionRadius: 5 },
};

interface Case {
    map?: Partial<BattleMapConfig>;
    mapState?: BattleMapState;
    invisible?: boolean;
}

const HIDDEN: [string, Case][] = [
    ['the dark', { map: { ambientLight: 'darkness' } }],
    ['the fog', { mapState: FOG }],
    ['invisibility', { invisible: true }],
];

const settle = () => act(() => vi.advanceTimersByTime(1500));

const cameraOf = (container: HTMLElement) =>
    (container.querySelector('[data-map-content]') as HTMLElement).style
        .transform;

function open(size: BattleMapConfig, { map, mapState, invisible }: Case) {
    const scene = fakeScene({ map: { ...size, ...map } });

    const { value, me, gob, ally } = scene;

    me.battleData.position = { x: 2, y: 2 };
    ally.battleData.position = { x: 3, y: 2 };
    gob.battleData.position = FOE_AT;

    if (invisible) gob.battleData.activeEffects = INVISIBLE;

    value.battle = { ...value.battle, ...(mapState && { mapState }) };

    const Wrapper = scene.wrapper;

    const tree = () => (
        <Wrapper>
            <TooltipProvider>
                <BattleMapPanel />
            </TooltipProvider>
        </Wrapper>
    );

    const { container, rerender } = render(tree());

    settle();

    return {
        container,
        camera: () => cameraOf(container),
        foeTurn() {
            value.turn = { ...value.turn, current: gob, isMyTurn: false };
            rerender(tree());
            settle();
        },
        reveal() {
            act(() => revealToken('gob'));
            settle();
        },
    };
}

describe('a player does not learn the place of an enemy that is not drawn', () => {
    it.each(HIDDEN)('hidden by %s: the camera stays', (_, hidden) => {
        for (const size of [COVERS, HUGE]) {
            const { container, camera, foeTurn, reveal } = open(size, hidden);

            const start = camera();

            expect(
                container.querySelector('[data-fx-participant="gob"]')
            ).toBeNull();

            foeTurn();
            expect(camera()).toBe(start);

            reveal();
            expect(camera()).toBe(start);
            cleanup();
        }
    });

    it.each(HIDDEN)('hidden by %s: no dot on the minimap', (_, hidden) => {
        const { container } = open(HUGE, hidden);

        expect(
            container.querySelector('[data-minimap-participant="me"]')
        ).not.toBeNull();
        expect(
            container.querySelector('[data-minimap-participant="gob"]')
        ).toBeNull();
    });

    it('follows the turn to an enemy in the light of a lamp', () => {
        for (const size of [COVERS, HUGE]) {
            const { container, camera, foeTurn } = open(size, {
                map: { ambientLight: 'darkness', lights: [lamp] },
            });

            const start = camera();

            expect(
                container.querySelector('[data-fx-participant="gob"]')
            ).not.toBeNull();

            foeTurn();
            expect(camera()).not.toBe(start);
            cleanup();
        }
    });
});

describe('a map mode decides who is seen', () => {
    const { me, gob } = fakeScene();

    const own = {
        ...me,
        battleData: { ...me.battleData, position: { x: 2, y: 2 } },
    };

    const foe = {
        ...gob,
        battleData: { ...gob.battleData, position: FOE_AT },
    };

    const show = (currentId: string, seen: string[]) => (
        <BattleMap
            map={HUGE}
            participants={[own, foe]}
            view={{
                currentId,
                camera: { follow: true, selfId: null },
                mode: {
                    cells: null,
                    visibleIds: new Set(seen),
                    ownIds: new Set(['me']),
                    showDormant: false,
                    dark: false,
                },
            }}
        />
    );

    it.each([
        [['me'], false],
        [['me', 'gob'], true],
    ])('seen: %s', (seen, moves) => {
        const { container, rerender } = render(show('me', seen));

        settle();

        const start = cameraOf(container);

        rerender(show('gob', seen));
        settle();

        expect(cameraOf(container) !== start).toBe(moves);
        expect(
            !!container.querySelector('[data-minimap-participant="gob"]')
        ).toBe(moves);
    });
});
