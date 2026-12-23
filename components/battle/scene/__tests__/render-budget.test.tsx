// @vitest-environment happy-dom

import { Profiler, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createRenderProfile, type RenderReport } from './fiber-profile';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

vi.mock('@/lib/hooks/battle/scene/usePusherBattleSync', () => ({
    usePusherBattleSync: () => ({ connectionState: 'connected' }),
}));
vi.mock('@/lib/api/client', async (orig) => ({
    ...(await orig<typeof import('@/lib/api/client')>()),
    campaignPost: vi.fn(),
}));

import '@/components/systems/registry';
import { hoverCell } from '@/components/battle/map/__tests__/grid-pointer';
import { BattleSceneProvider } from '@/components/battle/scene/BattleSceneProvider';
import { BattleScreen } from '@/components/battle/scene/BattleScreen';
import { campaignPost } from '@/lib/api/client';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    BattleSceneActionsContext,
    BattleSceneChromeContext,
    BattleSceneDataContext,
    BattleSceneIntentsContext,
    BattleSceneStatusContext,
    useBattleScene,
    useBattleSceneValue,
} from '@/lib/hooks/battle';
import type { BattleSceneValue } from '@/lib/hooks/battle/types';
import { battleQueryKey } from '@/lib/hooks/battles';
import { writeBattleDelta } from '@/lib/hooks/battles/write-battle-delta';
import { ConfirmContext, DESKTOP_QUERY } from '@/lib/hooks/common';
import { render } from '@/lib/i18n/test/render-uk';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleScene, ClientBattleDelta } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';

enableRealIntl();

const USER = 'u1';

const PARTICIPANTS = 10;

const map: BattleMapConfig = {
    cols: 60,
    rows: 40,
    background: null,
    opacity: 0.3,
    blocked: ['20:20', '21:20', '22:20'],
    walls: ['10:10:e', '10:11:e'],
};

function participant(index: number): BattleParticipant {
    const base = createMockParticipant();

    const ally = index % 2 === 0;

    const id = index === 0 ? 'me' : `p${index}`;

    return {
        ...base,
        basicInfo: {
            ...base.basicInfo,
            id,
            name: id,
            side: ally ? ParticipantSide.ALLY : ParticipantSide.ENEMY,
            sourceType: 'unit',
            controlledBy: index === 0 ? USER : 'dm',
        },
        combatStats: {
            ...base.combatStats,
            currentHp: 20,
            maxHp: 20,
            speed: 60,
        },
        battleData: {
            ...base.battleData,
            position: { x: 4 + index * 3, y: ally ? 6 : 12 },
            attacks: [
                {
                    id: 'bow',
                    name: 'Bow',
                    type: AttackType.RANGED,
                    attackBonus: 5,
                    damageDice: '1d8',
                    damageType: 'piercing',
                    range: '150',
                },
            ],
        },
        spellcasting: { ...base.spellcasting, knownSpells: [] },
    };
}

const battle = (isDM: boolean) =>
    ({
        id: 'b1',
        campaignId: 'c1',
        name: 'Ambush',
        status: 'active',
        participants: [],
        currentRound: 1,
        currentTurnIndex: 0,
        initiativeOrder: Array.from({ length: PARTICIPANTS }, (_, i) =>
            participant(i)
        ),
        pendingSummons: [],
        battleLog: [],
        createdAt: '',
        version: 5,
        isDM,
        rules: DEFAULT_RULES,
        campaign: { id: 'c1', friendlyFire: false },
        pendingChoice: null,
        map,
    }) as unknown as BattleScene;

const hpDelta: ClientBattleDelta = {
    battleId: 'b1',
    version: 6,
    scene: { status: 'active', round: 1, turnIndex: 0, pendingChoice: null },
    upserted: [],
    patched: [{ id: 'p3', combatStats: { currentHp: 13 } }],
    removed: [],
    log: [],
};

vi.stubGlobal('fetch', () => new Promise(() => undefined));

vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === DESKTOP_QUERY,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
}));

vi.stubGlobal(
    'ResizeObserver',
    class {
        constructor(
            private cb: (
                e: { contentRect: { width: number; height: number } }[]
            ) => void
        ) {}
        observe() {
            this.cb([{ contentRect: { width: 800, height: 600 } }]);
        }
        disconnect() {}
        unobserve() {}
    }
);

const probe: { scene: BattleSceneValue | null } = { scene: null };

function Probe() {
    const value = useBattleScene();

    useEffect(() => {
        probe.scene = value;
    });

    return null;
}

function Page() {
    const { value } = useBattleSceneValue('c1', 'b1', USER);

    return value ? (
        <BattleSceneProvider value={value}>
            <BattleScreen />
            <Probe />
        </BattleSceneProvider>
    ) : null;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const settle = (ms = 60) => act(() => wait(ms));

async function mount(isDM: boolean) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });

    client.setQueryData(battleQueryKey('c1', 'b1'), battle(isDM));

    const profile = createRenderProfile({
        data: BattleSceneDataContext as never,
        actions: BattleSceneActionsContext as never,
        intents: BattleSceneIntentsContext as never,
        chrome: BattleSceneChromeContext as never,
        status: BattleSceneStatusContext as never,
    });

    const { container } = render(
        <QueryClientProvider client={client}>
            <ConfirmContext.Provider value={async () => true}>
                <Profiler id="battle" onRender={profile.onRender}>
                    <Page />
                </Profiler>
            </ConfirmContext.Provider>
        </QueryClientProvider>
    );

    profile.attach(container);

    await waitFor(() =>
        expect(container.querySelector('[data-fx-clip]')).not.toBeNull()
    );
    await settle(400);
    expect(container.querySelector('[data-map-minimap]')).not.toBeNull();

    return { client, container, profile };
}

const MAP_LAYERS = [
    'MapStageImpl',
    'GridLayer',
    'GridStatic',
    'GridMarks',
    'MapTokensLayer',
    'MapTokenImpl',
    'MapFogLayer',
    'LightingCanvas',
    'HazardFxCanvas',
    'MinimapPanel',
    'MapBleed',
];

interface Budget {
    commits: number;
    components: number;
    /** components that must not render at all */
    idle: string[];
}

/** `RENDER_REPORT=1` prints the numbers; the limits are the measured counts with a small reserve. */
function check(name: string, report: RenderReport, budget: Budget) {
    const components = [...report.renders.values()].reduce((s, n) => s + n, 0);

    if (process.env.RENDER_REPORT)
        console.info(
            [
                `## ${name}: commits=${report.commits} ms=${report.actualMs.toFixed(1)} components=${components}`,
                `consumers=${JSON.stringify(report.consumers)}`,
                [...report.renders]
                    .sort((x, y) => y[1] - x[1])
                    .slice(0, 30)
                    .map(([k, n]) => `${k}:${n}`)
                    .join(' '),
            ].join('\n')
        );

    expect(report.commits, name).toBeGreaterThan(0);
    expect(report.commits, name).toBeLessThanOrEqual(budget.commits);
    expect(components, name).toBeLessThanOrEqual(budget.components);
    expect(
        budget.idle.filter((k) => report.renders.has(k)),
        name
    ).toEqual([]);
}

function drag(target: Element, type: string, x: number, y: number) {
    fireEvent(
        target,
        new PointerEvent(type, {
            bubbles: true,
            pointerId: 1,
            pointerType: 'mouse',
            clientX: x,
            clientY: y,
            button: 0,
            buttons: 1,
            isPrimary: true,
        })
    );
}

describe.each([
    ['player', false],
    ['dm', true],
])('render budget of the battle screen (%s)', (role, isDM) => {
    afterEach(() => {
        cleanup();
        vi.mocked(campaignPost).mockReset();
    });

    it('a delta with the HP of one participant', async () => {
        const { client, profile } = await mount(isDM);

        const report = await profile.measure(async () => {
            await act(() =>
                writeBattleDelta(client, battleQueryKey('c1', 'b1'), hpDelta)
            );
            await settle();
        });

        check(`${role}: hp delta`, report, {
            commits: 2,
            components: isDM ? 1950 : 400,
            idle: ['GridStatic'],
        });
    });

    it('hover over ten cells while moving and while aiming', async () => {
        const { container, profile } = await mount(isDM);

        const cells: GridPoint[] = Array.from({ length: 10 }, (_, i) => ({
            x: 5 + i,
            y: 7,
        }));

        const sweep = async () => {
            for (const cell of cells) {
                act(() => void hoverCell(container, cell));
                await settle(5);
            }
        };

        const moving = await profile.measure(sweep);

        const budget = {
            commits: 10,
            components: 40,
            idle: ['BattleMapPanel', 'BattleMap', ...MAP_LAYERS],
        };

        check(`${role}: hover x10, move`, moving, budget);
        expect(moving.renders.get('MapPathPreview')).toBe(10);

        await act(async () =>
            probe.scene?.intents.setMapAim({
                template: { shape: 'circle', size: 10 },
                casterId: 'me',
                range: 300,
                onAim: () => undefined,
            })
        );
        await settle();

        const aiming = await profile.measure(sweep);

        check(`${role}: hover x10, aim`, aiming, budget);
        expect(aiming.renders.get('TemplateLayer')).toBe(10);
    });

    it('camera pan of ten frames', async () => {
        const { container, profile } = await mount(isDM);

        const clip = container.querySelector('[data-fx-clip]') as Element;

        const zoomIn = container.querySelector(
            'button[aria-label="Збільшити"]'
        );

        if (zoomIn) fireEvent.click(zoomIn);

        await settle(100);

        const before = container
            .querySelector('[data-map-content]')
            ?.getAttribute('style');

        const report = await profile.measure(async () => {
            drag(clip, 'pointerdown', 400, 300);

            for (let i = 1; i <= 10; i++) {
                drag(clip, 'pointermove', 400 - i * 6, 300 - i * 6);
                await settle(5);
            }

            drag(clip, 'pointerup', 340, 240);
            await settle();
        });

        check(`${role}: pan x10`, report, {
            commits: 12,
            components: 60,
            idle: ['BattleMapPanel', ...MAP_LAYERS],
        });
        expect(report.renders.get('MinimapViewportRect')).toBe(10);
        expect(
            container.querySelector('[data-map-content]')?.getAttribute('style')
        ).not.toBe(before);
    });

    it('start and end of a pending mutation', async () => {
        const { profile } = await mount(isDM);

        let respond: (value: { delta: ClientBattleDelta }) => void = () => {};

        vi.mocked(campaignPost).mockImplementation(
            () => new Promise((resolve) => (respond = resolve))
        );

        const start = await profile.measure(async () => {
            await act(async () => {
                probe.scene?.actions.mapWeather.mutate({ weather: 'rain' });
            });
            await settle();
        });

        const budget = {
            commits: isDM ? 2 : 1,
            components: isDM ? 1750 : 220,
            idle: [
                'BattleScreen',
                'DesktopBattleLayout',
                'InitiativeTrack',
                'TurnDock',
                'GridStatic',
            ],
        };

        check(`${role}: mutation start`, start, budget);

        // an old version changes nothing in the cached scene
        const end = await profile.measure(async () => {
            await act(async () => respond({ delta: { ...hpDelta, version: 5 } }));
            await settle();
        });

        check(`${role}: mutation end`, end, budget);
    });
});
