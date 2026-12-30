import type { Prisma, Spell } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/server/systems/registry';
import {
    context,
    goblin,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { serverSpellMutation } from '@/lib/server/battles/mutations/spell/spell-default';
import { zoneCasterTurnStart } from '@/lib/utils/battle/spell/zones/schedule';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const whirl = {
    id: 'w1',
    campaignId: 'c1',
    name: 'Whirl',
    level: 0,
    groupId: null,
    icon: null,
    dice: 0,
    dieSides: null,
    upcastDice: null,
    upcastTargets: null,
    cost: 'action',
    targeting: {
        kind: 'template',
        shape: 'circle',
        size: 10,
        side: 'enemy',
        maxTargets: 5,
        exact: true,
        range: 120,
        zone: {
            rounds: 5,
            side: 'enemies',
            move: { feet: 10, by: 'drift', carry: true },
        },
    },
    resolution: { kind: 'auto' },
    spellEffects: [
        {
            kind: 'applyCondition',
            condition: 'restrained',
            duration: { rounds: 5 },
        },
    ],
    raceModifiers: [],
} as unknown as Spell;

const place = (
    p: BattleParticipant,
    x: number,
    y: number,
    known: string[] = []
) => ({
    ...p,
    spellcasting: { ...p.spellcasting, knownSpells: known },
    battleData: { ...p.battleData, position: { x, y } },
});

describe('cast of a carrying zone', () => {
    it('creatures restrained by the cast move with the drifting zone', async () => {
        const hero = place(
            participant('hero', { controlledBy: 'user-1' }),
            2,
            10,
            ['w1']
        );

        const gob = place(goblin, 10, 10);

        const map: BattleMapConfig = {
            cols: 30,
            rows: 20,
            background: null,
            opacity: 0.3,
        };

        const ctx = context({
            participants: [hero, gob],
            meta: { ...context().meta, map, rules: DEFAULT_RULES },
        });

        const out = await serverSpellMutation({
            loadSpell: vi.fn(async () => whirl),
            loadPool: async () => ({
                units: [],
                races: [] as unknown as Prisma.RaceGetPayload<object>[],
            }),
        })(ctx, {
            casterId: 'hero',
            spellId: 'w1',
            targetIds: ['gob'],
            diceRolls: [],
            targetCell: { x: 10, y: 10 },
        } as never);

        const cast = out.participants.find((p) => p.basicInfo.id === 'gob');

        expect(
            cast?.battleData.activeEffects.some((e) => e.carriedByZone)
        ).toBe(true);

        const zones = out.scene?.map?.spellZones ?? {};

        expect(Object.keys(zones)).toHaveLength(1);

        const drifted = zoneCasterTurnStart({
            map: out.scene?.map,
            casterId: 'hero',
            participants: out.participants,
            round: 2,
            rng: () => 0.5,
            rules: DEFAULT_RULES,
        });

        const after = drifted.participants.find(
            (p) => p.basicInfo.id === 'gob'
        );

        expect(after?.battleData.position).not.toEqual({ x: 10, y: 10 });
    });
});
