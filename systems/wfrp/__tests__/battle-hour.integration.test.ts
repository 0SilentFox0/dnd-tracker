import type { Prisma } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { fighter, unit } from './golden/fighters';
import { grimRules, PACK } from './golden/grim-pack';

import { ParticipantSide } from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import { battleCalls } from '@/lib/server/battles/__tests__/support/battle-calls';
import { battleWorld } from '@/lib/server/battles/__tests__/support/battle-world';
import {
    crowdOf,
    type HourActions,
    playHour,
    startGround,
    TURNS,
} from '@/lib/server/battles/__tests__/support/hour-of-play';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import type { PusherMessage } from '@/lib/utils/battle/pipeline/pusher-messages';
import type { BattleParticipant } from '@/types/battle';

// hoisted above every import: the counter has to be there before lib/db
const { countQueries } = await vi.hoisted(
    () => import('@/lib/server/battles/__tests__/support/query-counter')
);

const PRINT = process.env.BATTLE_COST === 'print';

const AREA = 'Furnace Burst';

const rules = grimRules('canon5e');

let crowd: BattleParticipant[] = [];

const world = battleWorld('hour-wfrp', undefined, {
    rules: rules as unknown as Prisma.InputJsonObject,
    participants: async () => crowd,
});

const { ids } = world;

const sent: PusherMessage[] = [];

const depsOf = world.deps;

world.deps = (userId, over) =>
    depsOf(userId, { publish: (m) => void sent.push(...m), ...over });

const calls = battleCalls(world);

const actions: HourActions = {
    attack: (actor, foe) => ({
        attackerId: actor.basicInfo.id,
        targetId: foe.basicInfo.id,
        attackId: actor.battleData.attacks[0].id,
        d20Roll: 32,
        damageRolls: [],
    }),
    area: (actor, foes) =>
        actor.spellcasting.knownSpells.includes(AREA)
            ? {
                  casterId: actor.basicInfo.id,
                  spellId: AREA,
                  targetCell: foes[0].battleData.position,
                  targetIds: [foes[0].basicInfo.id],
                  diceRolls: [],
                  castRoll: 34,
              }
            : null,
};

describe.skipIf(!isLocalDevDatabaseEnv())('an hour of play, WFRP', () => {
    beforeAll(async () => {
        await world.setup();

        const { id: _, spellGroup: __, ...spell } = PACK.spells.find(
            (s) => s.name === AREA
        )! as unknown as Record<string, unknown>;

        await prisma.spell.create({
            data: {
                // the pack leaves the sheet columns of a spell to the database import
                ...({
                    type: 'aoe',
                    damageType: 'damage',
                    ...spell,
                } as unknown as Prisma.SpellUncheckedCreateInput),
                id: AREA,
                campaignId: ids.campaign,
            },
        });

        const hero = await fighter('canon5e', 'mage', {
            base: { ws: 45, wp: 60, int: 60 },
            skills: { 'channelling:fire': 30, 'language:magick': 30 },
            talents: ['Arcane Magic (Fire)'],
            spells: [AREA],
        });

        const brute = await unit('canon5e', 'brute', 'Scarred Brute');

        const of = (
            p: BattleParticipant,
            side: ParticipantSide,
            controlledBy: string
        ): BattleParticipant => ({
            ...p,
            basicInfo: {
                ...p.basicInfo,
                side,
                controlledBy,
                battleId: ids.battle,
            },
        });

        crowd = crowdOf(
            of(hero, ParticipantSide.ALLY, ids.player),
            of(brute, ParticipantSide.ENEMY, 'dm')
        );
    });

    afterAll(async () => {
        await world.cleanup();
        await prisma.$disconnect();
    });

    // measured on 2026-12-26, bytes: see docs/architecture/battle.md; the limits are about a fifth more
    it(
        'painted map with fog: what the database, the answers and Pusher send',
        { timeout: 300_000 },
        async () => {
            const ground = 'painted map with fog';

            await startGround(world, calls, ground, crowd);

            const hour = await playHour({
                world,
                calls,
                ground,
                actions,
                count: countQueries,
                sent,
            });

            if (PRINT) console.log('wfrp', JSON.stringify(hour));

            expect(hour.turns).toBe(TURNS);
            expect(hour.moves).toBeGreaterThanOrEqual(50);
            expect(hour.attacks).toBeGreaterThanOrEqual(35);
            expect(hour.areas).toBeGreaterThanOrEqual(12);
            expect(hour.unchangedReads).toBe(TURNS);
            expect(hour.refetches).toBe(0);
            expect(hour.over).toEqual([]);
            expect(hour.database).toBeLessThan(7.2e6);
            expect(hour.api).toBeLessThan(500e3);
            expect(hour.pusher).toBeLessThan(2.5e6);
        }
    );
});
