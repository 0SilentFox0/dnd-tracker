// @vitest-environment happy-dom

import type { ReactNode } from 'react';
import {
    cleanup,
    fireEvent,
    render,
    renderHook,
    screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ParticipantActions } from '../ParticipantActions';

import '@/lib/test/install-systems';
import '@/components/systems/registry';
import { useSystemBattleUi } from '@/components/battle/use-system-battle-ui';
import { ParticipantSourceType } from '@/lib/constants/battle';
import {
    BattleSceneContexts,
    useDmParticipantActions,
    useDmToolsUsage,
} from '@/lib/hooks/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import type { DmToolsMode } from '@/lib/utils/battle/dm-tools';
import { LAIR } from '@/systems/lair/rules/state';
import type { BattleParticipant } from '@/types/battle';

enableRealIntl();

afterEach(cleanup);

const lairAction = resolved({
    trigger: { event: 'action' },
    limits: { lair: true },
    effects: [],
});

const monster = ({
    lair = false,
    legendary = 0,
    active,
}: {
    lair?: boolean;
    legendary?: number;
    active?: boolean;
}): BattleParticipant => {
    const p = makeParticipant({
        id: 'dragon',
        side: 'enemy',
        abilities: lair ? [lairAction] : [],
    });

    const out: BattleParticipant = {
        ...p,
        basicInfo: { ...p.basicInfo, sourceType: ParticipantSourceType.UNIT },
        battleData: {
            ...p.battleData,
            ...(legendary > 0 && {
                legendary: {
                    actions: legendary,
                    actionsLeft: legendary,
                    resistLeft: 0,
                },
            }),
        },
    };

    return active === undefined
        ? out
        : LAIR.with(out, { active, baseResistances: 0 });
};

function Row({ p, mode }: { p: BattleParticipant; mode: DmToolsMode }) {
    const { row } = useDmParticipantActions({ onChangeHp: vi.fn() });

    return (
        <ParticipantActions
            participant={p}
            handlers={row}
            mode={mode}
            inUse={useDmToolsUsage(useSystemBattleUi().participantTools)}
            layout="row"
        />
    );
}

interface SceneOptions {
    system?: { key: string; modules?: string[] };
    status?: 'active' | 'prepared';
}

function sceneOf(
    p: BattleParticipant,
    { system = { key: 'dnd5e' }, status = 'active' }: SceneOptions = {}
) {
    const base = fakeScene({ isDM: true, status });

    const value = {
        ...base.value,
        battle: {
            ...base.value.battle,
            initiativeOrder: [p],
            rules: { ...base.value.battle.rules, system },
        },
        roster: { ...base.value.roster, allies: [], enemies: [p] },
    } as typeof base.value;

    const Wrapper = ({ children }: { children: ReactNode }) => (
        <base.wrapper>
            <BattleSceneContexts value={value}>{children}</BattleSceneContexts>
        </base.wrapper>
    );

    return { Wrapper, mutate: value.actions.updateParticipant.mutate };
}

function setup(
    p: BattleParticipant,
    { mode = 'advanced', ...scene }: SceneOptions & { mode?: DmToolsMode } = {}
) {
    const { Wrapper, mutate } = sceneOf(p, scene);

    render(<Row p={p} mode={mode} />, { wrapper: Wrapper });

    return mutate;
}

const inUse = (p: BattleParticipant, scene?: SceneOptions) => [
    ...renderHook(
        () => useDmToolsUsage(useSystemBattleUi().participantTools),
        { wrapper: sceneOf(p, scene).Wrapper }
    ).result.current,
];

const tiles = () =>
    screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'));

const lairTile = () => screen.queryByRole('button', { name: 'Лігво' });

const legendaryTile = () => screen.queryByRole('button', { name: 'Легендарна' });

describe('lair and legendary tiles of the DM tools', () => {
    it('stands between control and the legendary tile', () => {
        setup(monster({ lair: true, legendary: 3 }));

        expect(tiles()).toEqual([
            'HP',
            'Керувати',
            'Лігво',
            'Легендарна',
            'Вбити',
            'У резерв',
            'Видалити',
        ]);
    });

    it('a participant with a lair and no legendary actions still opens the legendary dialog', () => {
        setup(monster({ lair: true }));

        expect(lairTile()).toBeTruthy();
        expect(legendaryTile()).toBeTruthy();
    });

    it('stays in simple mode as a tool in use, with the tile that opens its actions', () => {
        setup(monster({ lair: true }), { mode: 'simple' });

        expect(lairTile()).toBeTruthy();
        expect(legendaryTile()).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Керувати' })).toBeNull();
    });

    it.each([
        [undefined, 'false', true],
        [false, 'false', true],
        [true, 'true', false],
    ])('active %s: pressed %s, a click sends %s', (active, pressed, next) => {
        const mutate = setup(monster({ lair: true, active }));

        expect(lairTile()).toHaveAttribute('aria-pressed', pressed);

        fireEvent.click(lairTile()!);

        expect(mutate).toHaveBeenCalledExactlyOnceWith({
            participantId: 'dragon',
            data: { lairActive: next },
        });
    });

    it('is absent without the module; only own legendary actions show the legendary tile', () => {
        const system = { key: 'd20', modules: [] };

        setup(monster({ lair: true }), { system });

        expect(lairTile()).toBeNull();
        expect(legendaryTile()).toBeNull();

        cleanup();
        setup(monster({ lair: true, legendary: 3 }), { system });

        expect(lairTile()).toBeNull();
        expect(legendaryTile()).toBeTruthy();
    });

    it('is absent before the battle starts', () => {
        setup(monster({ lair: true, legendary: 3 }), { status: 'prepared' });

        expect(lairTile()).toBeNull();
        expect(legendaryTile()).toBeNull();
    });
});

describe('lair tool in use', () => {
    const bare = { key: 'd20', modules: [] };

    it.each<[string, BattleParticipant, SceneOptions, string[]]>([
        [
            'a lair creature',
            monster({ lair: true }),
            {},
            ['pLair', 'pLegendary'],
        ],
        [
            'a creature moved out',
            monster({ active: false }),
            {},
            ['pLair', 'pLegendary'],
        ],
        [
            'a lair creature before the start',
            monster({ lair: true }),
            { status: 'prepared' },
            ['pLair', 'pLegendary'],
        ],
        ['no lair creature', monster({}), {}, []],
        [
            'only legendary actions',
            monster({ legendary: 3 }),
            {},
            ['pLegendary'],
        ],
        [
            'a lair creature without the module',
            monster({ lair: true, active: true }),
            { system: bare },
            [],
        ],
        [
            'legendary actions in a system without them',
            monster({ legendary: 3 }),
            { system: { key: 'wfrp' } },
            [],
        ],
    ])('party with %s', (_, p, scene, expected) => {
        expect(inUse(p, scene)).toEqual(expected);
    });
});
