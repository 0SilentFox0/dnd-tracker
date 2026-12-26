// @vitest-environment happy-dom
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

vi.mock('next/dynamic', () => ({ default: () => () => null }));
vi.mock('@/components/battle/map/panels/BattleMapPanel', () => ({
    BattleMapPanel: () => <div data-stub="map" />,
}));
vi.mock('@/components/battle/map/bubble/TokenBubble', () => ({
    TokenBubble: () => null,
}));
vi.mock('@/components/audio/AudioDock', () => ({
    AudioDock: ({ placement }: { placement: string }) => (
        <div data-stub="audio">{placement}</div>
    ),
}));

import '@/components/systems/registry';
import { DesktopBattleLayout } from '@/components/battle/scene/layout/DesktopBattleLayout';
import {
    fakeScene,
    type FakeSceneOptions,
} from '@/lib/hooks/battle/__tests__/fake-scene';
import { resetHudVisibility } from '@/lib/hooks/battle/scene/hud/useHudVisibility';
import { render } from '@/lib/i18n/test/render-uk';
import type { BattleScene } from '@/types/api';

enableRealIntl();

vi.stubGlobal(
    'ResizeObserver',
    class {
        observe() {}
        disconnect() {}
        unobserve() {}
    }
);

const map = { cols: 20, rows: 12 } as BattleScene['map'];

const html = (opts: FakeSceneOptions, noHero = false) => {
    const scene = fakeScene({ map, ...opts });

    if (noHero) scene.value.roster.hero = undefined;

    return render(<DesktopBattleLayout onComplete={vi.fn()} />, {
        wrapper: scene.wrapper,
    }).container.innerHTML;
};

describe('the battle screen without a layout', () => {
    afterEach(() => {
        cleanup();
        resetHudVisibility();
    });

    it('DM', () => {
        expect(html({ isDM: true })).toMatchSnapshot();
    });

    it('player on their turn', () => {
        expect(html({ isMyTurn: true })).toMatchSnapshot();
    });

    it('player without a hero', () => {
        expect(html({ isMyTurn: false }, true)).toMatchSnapshot();
    });

    it('DM in the player view', () => {
        expect(html({ playerView: true })).toMatchSnapshot();
    });

    it('columns', () => {
        expect(html({ map: null })).toMatchSnapshot();
    });
});
