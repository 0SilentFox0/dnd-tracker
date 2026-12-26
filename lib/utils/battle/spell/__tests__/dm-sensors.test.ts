import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { withoutDmSensors } from '@/lib/utils/battle/spell/zones/hidden-zones';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, SpellSensor } from '@/types/battle/grid';

const sensor = (casterId: string): SpellSensor => ({
    casterId,
    spellId: 's',
    spellName: 'Eye',
    kind: 'sight',
    anchor: { cell: { x: 1, y: 1 } },
    radius: 3,
    untilRound: 9,
});

const owned = (id: string, controlledBy: string): BattleParticipant => {
    const p = makeParticipant({ id });

    return { ...p, basicInfo: { ...p.basicInfo, controlledBy } };
};

const dm = owned('dm1', 'dm');

const hero = owned('h1', 'u1');

const mapWith = (sensors: Record<string, SpellSensor>) =>
    ({ width: 5, height: 5, sensors }) as unknown as BattleMapConfig;

const player = { isDM: false, userId: 'u1' };

describe('withoutDmSensors', () => {
    it('strips DM-caster sensors for players, keeps own', () => {
        const out = withoutDmSensors(
            mapWith({ a: sensor('dm1'), b: sensor('h1') }),
            player,
            [dm, hero]
        );

        expect(Object.keys(out.sensors ?? {})).toEqual(['b']);
    });

    it("strips those of the DM's own hero in the player view of the DM", () => {
        const boss = owned('boss', 'dm-user');

        const out = withoutDmSensors(
            mapWith({ a: sensor('boss'), b: sensor('h1') }),
            { isDM: false, userId: null, dmUserIds: ['dm-user'] },
            [boss, hero]
        );

        expect(Object.keys(out.sensors ?? {})).toEqual(['b']);
    });

    it('drops the key when only DM sensors remain (merged delta result)', () => {
        const merged = mapWith({ a: sensor('dm1') });

        expect(withoutDmSensors(merged, player, [dm, hero])).not.toHaveProperty(
            'sensors'
        );
    });

    it('the DM sees everything', () => {
        const map = mapWith({ a: sensor('dm1') });

        expect(
            withoutDmSensors(map, { isDM: true, userId: 'x' }, [dm, hero])
        ).toBe(map);
    });
});
