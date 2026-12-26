import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { withCharMods } from '@/systems/wfrp/rules/characteristics/char-stats';
import { fortuneMax, readCharacteristics } from '@/systems/wfrp/rules/characteristics/keys';
import {
    type Characteristics,
    DEFAULT_CHARACTERISTICS,
} from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpSheetBlock } from '@/systems/wfrp/rules/characteristics/sheet-block';
import { withTalentStats } from '@/systems/wfrp/rules/characteristics/talent-stats';
import { collectAttackMods } from '@/systems/wfrp/rules/combat/attack-mods';
import {
    canonRules,
    ctxOf,
    unit,
} from '@/systems/wfrp/rules/combat/resolve-attack/__tests__/fixtures';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { onSession } from '@/systems/wfrp/rules/session';
import { SHEET_SLOT } from '@/systems/wfrp/rules/slots';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const luck = {
    abilities: [
        {
            id: 'a1',
            trigger: { event: 'passive' },
            effects: [{ kind: 'wfrpFortuneMax', add: 1 }],
        },
    ],
};

const hero = (talents: Record<string, number>): Characteristics => ({
    ...DEFAULT_CHARACTERISTICS,
    fate: 2,
    talents,
});

describe('wfrpFortuneMax (RES-1)', () => {
    it('adds one Fortune per rank to the maximum, over Fate', () => {
        const c = withTalentStats(hero({ luck: 2 }), new Map([['luck', luck]]));

        expect(c.talentStats).toEqual({ fortune: 2 });
        expect(fortuneMax(c)).toBe(4);
        expect(fortuneMax(hero({ luck: 2 }))).toBe(2);
    });

    it('a talent change recomputes it and losing the talent drops it', () => {
        const feats = new Map([['luck', luck]]);

        const two = withTalentStats(hero({ luck: 2 }), feats);

        expect(withTalentStats({ ...two, talents: {} }, feats).talentStats).toBeUndefined();
    });

    it('shows on the sheet and refills to the new maximum after a session', () => {
        const c = withTalentStats(hero({ luck: 2 }), new Map([['luck', luck]]));

        const block = SHEET_SLOT.read(
            wfrpSheetBlock({ characteristics: c, resources: {} } as never)
        );

        expect(block?.fortuneMax).toBe(4);
        expect(block?.fortune).toBe(4);
        expect(onSession({ fortune: 0 }, c).fortune).toBe(4);
    });

    it('a battle fold of characteristic mods keeps the Fortune bonus', () => {
        const base = withTalentStats(hero({ luck: 1 }), new Map([['luck', luck]]));

        const p = {
            ...unit('h'),
            battleData: {
                ...unit('h').battleData,
                resolvedAbilities: [
                    resolved({
                        trigger: { event: 'passive' },
                        effects: [{ kind: 'modifyStat', stat: 'wfrpT', flat: 5 }],
                    } as never),
                ],
            },
        };

        const folded = withCharMods(base, [p], 'h');

        expect(folded.base.t).toBe(base.base.t + 5);
        expect(fortuneMax(readCharacteristics({ characteristics: folded }))).toBe(3);
    });
});

describe('darkness (DARK-1)', () => {
    const sense = (kind: string, range = 60) =>
        resolved({
            trigger: { event: 'passive' },
            effects: [{ kind: 'flag', flag: 'sense', sense: kind, range }],
        } as never);

    const mods = (map: BattleMapConfig | null, attacker: BattleParticipant) => {
        const target = unit('t', ParticipantSide.ENEMY, 1);

        return collectAttackMods({
            ctx: ctxOf({ attacker, target, map, participants: [attacker, target] }),
            edition: editionOf(canonRules),
            kind: 'melee',
        });
    };

    const withSense = (kind?: string, range?: number): BattleParticipant => {
        const a = unit('a');

        return kind
            ? {
                  ...a,
                  battleData: {
                      ...a.battleData,
                      resolvedAbilities: [sense(kind, range)],
                  },
              }
            : a;
    };

    const dark = testMap(10, 10, { ambientLight: 'darkness' });

    it('a target in darkness gives Disadvantage', () => {
        const r = mods(dark, withSense());

        expect(r.disadvantage).toBe(1);
        expect(r.mods.map((m) => m.key)).toContain('darkness');
    });

    it('a lamp of the map over the target removes it', () => {
        const lamp = { color: '#fff', intensity: 1, flicker: 0, radius: 1 };

        const lit = (x: number) =>
            mods({ ...dark, lights: [{ ...lamp, x, y: 0 }] }, withSense());

        expect(lit(2).disadvantage).toBe(0);
        expect(lit(5).disadvantage).toBe(1);
    });

    it('darkvision within range removes it; out of range it stays', () => {
        expect(mods(dark, withSense('darkvision', 60)).disadvantage).toBe(0);
        expect(mods(dark, withSense('darkvision', 0)).disadvantage).toBe(1);
    });

    it('magical darkness is not seen through by darkvision', () => {
        const magic = testMap(10, 10, {
            terrain: { '1:0': { kind: 'hazard', light: 'darkness' } },
            ambientLight: 'bright',
        });

        expect(mods(magic, withSense('darkvision', 60)).disadvantage).toBe(1);
        expect(mods(magic, withSense('truesight', 60)).disadvantage).toBe(0);
    });

    it('a map without light data changes nothing', () => {
        expect(mods(testMap(10, 10), withSense()).disadvantage).toBe(0);
        expect(mods(null, withSense()).disadvantage).toBe(0);
    });
});
