import { describe, expect, it } from 'vitest';

import { opaqueZoneKey } from '@/lib/server/battles/spell/zone-key';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { spellZoneHazard } from '@/lib/utils/battle/spell/zones/hazard';
import { upcastTrigger } from '@/lib/utils/battle/spell/zones/upcast';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { SpellZone, ZoneTrigger } from '@/lib/utils/spells/model/schema';
import type { BattleMapConfig } from '@/types/battle/grid';

const trigger: ZoneTrigger = {
    upcastDice: 1,
    effects: [
        { kind: 'dealDamage', amount: '6d12', damageType: 'radiant' },
        {
            kind: 'when',
            if: { type: 'not', condition: { type: 'actorIsEnemy' } },
            then: [{ kind: 'heal', amount: '4d12' }],
        },
        { kind: 'dealDamage', amount: 7, damageType: 'fire' },
    ],
};

describe('zone trigger upcastDice', () => {
    it('adds upcastDice per level above the spell level to dice strings, nested ones too', () => {
        const out = upcastTrigger(trigger, 2);

        expect(out?.effects[0]).toMatchObject({ amount: '8d12' });
        expect(out?.effects[1]).toMatchObject({
            then: [{ kind: 'heal', amount: '6d12' }],
        });
        expect(out?.effects[2]).toMatchObject({ amount: 7 });
    });

    it('scales the first dice term of a formula amount; formulas without dice stay', () => {
        const t: ZoneTrigger = {
            upcastDice: 1,
            effects: [
                {
                    kind: 'dealDamage',
                    amount: { formula: 'floor(6d12/2)' },
                    damageType: 'radiant',
                },
                { kind: 'heal', amount: { formula: '4d12 + spell_mod' } },
                {
                    kind: 'dealDamage',
                    amount: { formula: 'spell_mod' },
                    damageType: 'fire',
                },
            ],
        };

        const out = upcastTrigger(t, 2);

        expect(out?.effects[0]).toMatchObject({
            amount: { formula: 'floor(8d12/2)' },
        });
        expect(out?.effects[1]).toMatchObject({
            amount: { formula: '6d12 + spell_mod' },
        });
        expect(out?.effects[2]).toMatchObject({
            amount: { formula: 'spell_mod' },
        });
    });

    it('leaves the trigger alone at the base level or without upcastDice', () => {
        expect(upcastTrigger(trigger, 0)).toBe(trigger);

        const plain = { effects: trigger.effects };

        expect(upcastTrigger(plain, 3)).toBe(plain);
    });

    it('registerZone scales every trigger with the cast level', () => {
        const zone: SpellZone = {
            rounds: 10,
            side: 'all',
            onEnter: trigger,
            onTurnEnd: trigger,
        };

        const spell: CastableSpell = {
            id: 'cc',
            name: 'Conjure Celestial',
            level: 7,
            groupId: null,
            definition: {
                dice: 4,
                cost: 'action',
                targeting: {
                    kind: 'template',
                    shape: 'circle',
                    size: 10,
                    side: 'all',
                    maxTargets: 20,
                    zone,
                },
                resolution: { kind: 'auto' },
                effects: [],
                raceModifiers: [],
            },
        };

        const caster = createMockParticipant();

        const map = spellZoneHazard({
            zoneKey: opaqueZoneKey,
            map: {
                cols: 14,
                rows: 14,
                background: null,
                opacity: 0.3,
            } as BattleMapConfig,
            spell,
            cells: ['3:3', '4:3'],
            round: 1,
            casterId: caster.basicInfo.id,
            caster,
            dc: 15,
            centre: { x: 3, y: 3 },
            castLevel: 9,
        }) as BattleMapConfig;

        const rt = Object.values(map.spellZones ?? {})[0];

        expect(rt.triggers.onEnter?.effects[0]).toMatchObject({
            amount: '8d12',
        });
        expect(rt.onTurnEnd?.effects[0]).toMatchObject({ amount: '8d12' });
    });
});
