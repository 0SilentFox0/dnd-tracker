// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { MapSensorsLayer } from '../MapSensorsLayer';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { eyesVisibleTo } from '@/lib/utils/battle/fog/sensors';
import type { BattleMapConfig } from '@/types/battle-grid';

afterEach(cleanup);

const map: BattleMapConfig = {
    cols: 10,
    rows: 10,
    background: null,
    opacity: 1,
    sensors: {
        a: {
            casterId: 'hero',
            spellId: 'eye',
            spellName: 'Eye',
            kind: 'sight',
            anchor: { cell: { x: 3, y: 3 } },
            radius: 4,
            untilRound: 9,
            eye: true,
        },
    },
};

const hero = (() => {
    const base = createMockParticipant();

    return {
        ...base,
        basicInfo: { ...base.basicInfo, id: 'hero', controlledBy: 'u1' },
    };
})();

const eyesFor = (viewer: { isDM: boolean; userId: string }) =>
    eyesVisibleTo(map, [hero], viewer);

const draw = (eyes: ReturnType<typeof eyesFor>) =>
    render(
        <svg>
            <MapSensorsLayer eyes={eyes} grid="square" />
        </svg>
    ).container.querySelectorAll('[data-map-sensor]').length;

describe('MapSensorsLayer', () => {
    it('is drawn for the owner and the DM, not for another player', () => {
        expect(draw(eyesFor({ isDM: false, userId: 'u1' }))).toBe(1);
        cleanup();
        expect(draw(eyesFor({ isDM: true, userId: 'dm' }))).toBe(1);
        cleanup();
        expect(draw(eyesFor({ isDM: false, userId: 'u2' }))).toBe(0);
    });
});
