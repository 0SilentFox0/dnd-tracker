// @vitest-environment happy-dom

import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { useBattleMapScene } from '@/lib/hooks/battle/scene/map/useBattleMapScene';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import type { BattleMapConfig, SpellZoneRuntime } from '@/types/battle/grid';

enableRealIntl();

const zone = (casterId: string): SpellZoneRuntime => ({
    casterId,
    spellId: 's',
    spellName: 'Glyph of Warding',
    side: 'enemies',
    triggers: {},
    hidden: true,
});

const map: BattleMapConfig = {
    cols: 10,
    rows: 5,
    background: null,
    opacity: 0.3,
    terrain: {
        '1:1': { kind: 'hazard', zoneId: 'foe-glyph' },
        '2:2': { kind: 'hazard', zoneId: 'own-glyph' },
        '3:3': { kind: 'wall' },
    },
    spellZones: { 'foe-glyph': zone('gob'), 'own-glyph': zone('me') },
};

function shown(isDM: boolean) {
    const scene = fakeScene({ isDM, map });

    const { result } = renderHook(() => useBattleMapScene(), {
        wrapper: scene.wrapper,
    });

    return result.current?.map;
}

describe('hidden zones on the map a viewer draws', () => {
    it('hides a foe zone from a player, keeps their own and plain terrain', () => {
        const m = shown(false);

        expect(Object.keys(m?.terrain ?? {}).sort()).toEqual(['2:2', '3:3']);
        expect(Object.keys(m?.spellZones ?? {})).toEqual(['own-glyph']);
    });

    it('shows every zone to the DM', () => {
        const m = shown(true);

        expect(Object.keys(m?.terrain ?? {})).toHaveLength(3);
        expect(Object.keys(m?.spellZones ?? {})).toHaveLength(2);
    });
});
