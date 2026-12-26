import type { Prisma } from '@prisma/client';
import { vi } from 'vitest';

import {
    dropLibrary,
    type LibraryKind,
    libraryKnownSpells,
    seedLibrary,
    worldSpell,
} from './battle-library';

import '@/lib/server/systems/registry';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import { defaultPipelineDeps } from '@/lib/server/battles/pipeline-deps';
import { loadBattle } from '@/lib/server/battles/store/load-battle';
import { saveBattle } from '@/lib/server/battles/store/save-battle';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { PipelineDeps } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { toInputJson } from '@/lib/utils/common/records/json';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, TerrainCell } from '@/types/battle/grid';

export const HERO_COUNT = 5;

export const GOBLIN_COUNT = 6;

const COLS = 40;

const ROWS = 30;

const base = createMockParticipant();

const worldRules = { system: { key: 'dnd5e' } };

const longText = (seed: string) => `${seed} `.repeat(40).trim();

const worldIds = (key: string) => ({
    player: `${key}-player`,
    dm: `${key}-dm`,
    campaign: `${key}-campaign`,
    battle: `${key}-battle`,
    spell: `${key}-spell`,
    transformSpell: `${key}-transform`,
    summonSpell: `${key}-summon`,
    template: `${key}-template`,
});

export type WorldIds = ReturnType<typeof worldIds>;

interface FighterOptions {
    side?: ParticipantSide;
    controlledBy: string;
    position: { x: number; y: number };
    hp: number;
    knownSpells: string[];
}

function fighter(
    ids: WorldIds,
    id: string,
    over: FighterOptions
): BattleParticipant {
    return createMockParticipant({
        basicInfo: {
            ...base.basicInfo,
            id,
            name: id,
            sourceId: `${id}-source`,
            battleId: ids.battle,
            side: over.side ?? ParticipantSide.ALLY,
            controlledBy: over.controlledBy,
        },
        combatStats: {
            ...base.combatStats,
            maxHp: over.hp,
            currentHp: over.hp,
        },
        spellcasting: {
            spellSlots: { '1': { max: 4, current: 4 } },
            knownSpells: over.knownSpells,
        },
        battleData: {
            ...base.battleData,
            position: over.position,
            attacks: [
                {
                    id: 'sword',
                    name: 'Sword',
                    type: AttackType.MELEE,
                    attackBonus: 5,
                    damageDice: '1d8',
                    damageType: 'slashing',
                },
            ],
            resolvedAbilities: Array.from({ length: 10 }, (_, i) =>
                resolved({
                    id: `${id}-ability-${i}`,
                    name: `Ability ${i}`,
                    description: longText(`What ability ${i} does.`),
                    trigger: { event: 'kill', role: 'killer' },
                    effects: [{ kind: 'tempHp', amount: 1, target: 'self' }],
                })
            ),
        },
    });
}

/** Five heroes and six goblins side by side on a painted 40x30 map */
export function worldParticipants(
    ids: WorldIds,
    knownSpells: string[] = [ids.spell]
): BattleParticipant[] {
    return [
        ...Array.from({ length: HERO_COUNT }, (_, i) =>
            fighter(ids, `hero-${i}`, {
                controlledBy: ids.player,
                position: { x: 5, y: 5 + i },
                hp: 40,
                knownSpells,
            })
        ),
        ...Array.from({ length: GOBLIN_COUNT }, (_, i) =>
            fighter(ids, `goblin-${i}`, {
                side: ParticipantSide.ENEMY,
                controlledBy: 'dm',
                position: { x: 6, y: 5 + i },
                hp: 400,
                knownSpells,
            })
        ),
    ];
}

/** 300 painted cells away from the fighters */
export const worldTerrain = (): Record<string, TerrainCell> =>
    Object.fromEntries(
        Array.from({ length: 300 }, (_, i) => [
            `${10 + (i % 30)}:${15 + Math.floor(i / 30)}`,
            { kind: 'difficult', label: 'Mud', difficult: true } as const,
        ])
    );

export const worldMap = (): BattleMapConfig => ({
    cols: COLS,
    rows: ROWS,
    background: null,
    opacity: 1,
    blocked: Array.from({ length: 20 }, (_, i) => `0:${i}`),
    terrain: worldTerrain(),
});

const worldFog = {
    mode: 'vision',
    visionRadius: 8,
    revealed: Array.from({ length: 20 }, (_, y) => [y, 0, 20]),
};

/** Another rule system for the same campaign and map */
export interface WorldSetting {
    rules: Prisma.InputJsonObject;
    participants: (ids: WorldIds) => Promise<BattleParticipant[]>;
}

/** `library`: a campaign with some hundred spells and units instead of the one spell the fighters cast */
export function battleWorld(
    key: string,
    library?: LibraryKind,
    setting?: WorldSetting
) {
    const ids = worldIds(key);

    const rules = setting?.rules ?? worldRules;

    const args = (userId: string) => ({
        battleId: ids.battle,
        campaignId: ids.campaign,
        userId,
    });

    async function current(userId = ids.dm) {
        const battle = await loadBattle(prisma, args(userId));

        if (!battle) throw new Error('battle not found');

        return battle;
    }

    async function cleanup() {
        await dropLibrary(ids);
        await prisma.campaign.deleteMany({ where: { id: ids.campaign } });
        await prisma.user.deleteMany({
            where: { id: { in: [ids.player, ids.dm] } },
        });
    }

    async function setup() {
        await cleanup();
        await prisma.user.createMany({
            data: [ids.player, ids.dm].map((id) => ({
                id,
                email: `${id}@x.test`,
                displayName: id,
            })),
        });
        await prisma.campaign.create({
            data: {
                id: ids.campaign,
                name: key,
                inviteCode: `${key}-code`,
                dmUserId: ids.dm,
                rules,
                members: {
                    create: [
                        { userId: ids.player, role: 'player' },
                        { userId: ids.dm, role: 'dm' },
                    ],
                },
            },
        });

        if (library) await seedLibrary(ids, library);
        else
            await prisma.spell.create({
                data: { ...worldSpell(ids), campaignId: ids.campaign },
            });
    }

    /** A running battle, hero-0 to act, nothing in the log yet */
    async function restart() {
        await prisma.battleScene.deleteMany({ where: { id: ids.battle } });
        await prisma.battleScene.create({
            data: {
                id: ids.battle,
                campaignId: ids.campaign,
                name: key,
                status: 'active',
                startedAt: new Date(),
                rules,
                map: toInputJson(worldMap()),
                mapState: {
                    create: {
                        removedEdges: [],
                        doors: {},
                        fog: worldFog as Prisma.InputJsonValue,
                        version: 1,
                    },
                },
            },
        });
        await saveBattle(prisma, await current(), {
            participants: setting
                ? await setting.participants(ids)
                : worldParticipants(ids, library && libraryKnownSpells(ids)),
            pending: [],
            events: [],
        });
    }

    /** Production wiring; only the session and the outside services are replaced. */
    const deps = (
        userId: string,
        over: Partial<PipelineDeps> = {}
    ): PipelineDeps => ({
        ...defaultPipelineDeps,
        getUserId: async () => userId,
        rateLimit: async () => ({
            allowed: true,
            count: 1,
            limit: 30,
            retryAfterSeconds: 10,
        }),
        publish: vi.fn(),
        onLeftActive: vi.fn(),
        planAudio: vi.fn(),
        afterResponse: vi.fn(),
        logLocale: async () => 'uk',
        ...over,
    });

    return {
        ids,
        params: { id: ids.campaign, battleId: ids.battle },
        current,
        cleanup,
        setup,
        restart,
        deps,
    };
}

export type BattleWorld = ReturnType<typeof battleWorld>;
