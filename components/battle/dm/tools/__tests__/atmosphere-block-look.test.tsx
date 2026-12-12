// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AtmosphereBlock } from '../AtmosphereBlock';

import '@/lib/test/install-systems';
import {
    MapToolsContext,
    type MapToolsValue,
} from '@/components/battle/map/panels/MapToolsContext';
import { useBattleSceneChrome } from '@/lib/hooks/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

afterEach(cleanup);

const lookTool = {
    look: {
        current: { floor: 1, wall: 'stone' },
        lights: [],
        brush: 'cell',
        floor: 1,
        stroke: { commit: vi.fn(), pending: new Map() },
        zoneFrom: null,
        setBrush: vi.fn(),
        pickFloor: vi.fn(),
        pickWall: vi.fn(),
        reset: vi.fn(),
        clickZone: vi.fn(),
        clickLight: vi.fn(),
        light: {
            params: { radius: 5, color: '#ffb347', intensity: 0.9, flicker: 0.7 },
            preset: null,
            selectPreset: vi.fn(),
            set: vi.fn(),
        },
    },
    tool: 'none',
    setTool: vi.fn(),
    active: false,
    editing: null,
    slot: {},
};

function Probe() {
    useBattleSceneChrome();

    return null;
}

function mount(value: Partial<MapToolsValue> | null) {
    const { wrapper: Wrapper } = fakeScene({ isDM: true });

    return render(
        <Wrapper>
            <Probe />
            <MapToolsContext
                value={
                    value && {
                        weatherTool: null,
                        lightTool: null,
                        lookTool: null,
                        followTurn: null,
                        fogTool: null,
                        ...value,
                    }
                }
            >
                <AtmosphereBlock mode="advanced" inUse={new Set()} />
            </MapToolsContext>
        </Wrapper>
    );
}

describe('AtmosphereBlock look panel', () => {
    it('shows the floor and lamps switch when a look tool exists', () => {
        mount({ lookTool: lookTool as never });

        expect(screen.getByRole('button', { name: 'Підлога' })).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Світло' })).toBeTruthy();
    });

    it('shows nothing without a look tool', () => {
        mount({ lookTool: null });

        expect(screen.queryByRole('button', { name: 'Світло' })).toBeNull();
    });
});
