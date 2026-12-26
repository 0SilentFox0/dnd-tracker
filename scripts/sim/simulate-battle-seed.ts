import type { Prisma } from '@prisma/client';

import {
    artifactRows,
    DRAGON_SET,
    RACES,
    SIM_CAMPAIGN_NAME,
    SIM_PLAYER,
    SIM_USER,
    SKILLS,
    UNITS,
} from './simulate-battle-scenario';

import { ParticipantSourceType } from '@/lib/constants/battle';
import { CampaignRole } from '@/lib/constants/campaign/campaigns';
import { prisma } from '@/lib/db';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { d20RowData } from '@/scripts/shared/d20-row-data';
import {
    branchLevelNodeId,
    buildTreeJson,
    racialNodeId,
} from '@/scripts/templates/systems/skilltrees/tree';

export async function seed() {
    await prisma.campaign.deleteMany({
        where: { name: SIM_CAMPAIGN_NAME, dmUserId: SIM_USER.id },
    });
    await prisma.user.upsert({
        where: { id: SIM_USER.id },
        update: {},
        create: SIM_USER,
    });
    await prisma.user.upsert({
        where: { id: SIM_PLAYER.id },
        update: {},
        create: SIM_PLAYER,
    });

    const campaign = await prisma.campaign.create({
        data: {
            name: SIM_CAMPAIGN_NAME,
            inviteCode: `SIM-${Date.now()}`,
            dmUserId: SIM_USER.id,
            rules: DEFAULT_RULES as Prisma.InputJsonObject,
        },
    });

    const campaignId = campaign.id;

    await prisma.campaignMember.create({
        data: { campaignId, userId: SIM_USER.id, role: CampaignRole.DM },
    });
    await prisma.campaignMember.create({
        data: { campaignId, userId: SIM_PLAYER.id, role: CampaignRole.PLAYER },
    });

    const raceIds: Record<string, string> = {};

    for (const [key, r] of Object.entries(RACES)) {
        raceIds[key] = (
            await prisma.race.create({
                data: { campaignId, ...r } as Prisma.RaceUncheckedCreateInput,
            })
        ).id;
    }

    const mainSkill = await prisma.mainSkill.create({
        data: { campaignId, name: 'Бойове мистецтво', color: '#c00' },
    });

    const skills: Record<string, string> = {};

    for (const [key, s] of Object.entries(SKILLS)) {
        const row = await prisma.skill.create({
            data: {
                campaignId,
                mainSkillId: mainSkill.id,
                name: s.name,
                abilities: s.abilities as unknown as Prisma.InputJsonValue,
            },
        });

        skills[key] = row.id;
    }

    const spell = await prisma.spell.create({
        data: {
            campaignId,
            name: 'Вогняна стріла',
            level: 1,
            type: 'target',
            damageType: 'damage',
            dice: 1,
            targeting: { kind: 'enemy' },
            resolution: { kind: 'auto' },
            spellEffects: [
                {
                    kind: 'dealDamage',
                    amount: { spellRoll: 100 },
                    damageType: 'fire',
                },
            ],
        },
    });

    const set = await prisma.artifactSet.create({
        data: { campaignId, ...DRAGON_SET },
    });

    const art: Record<string, string> = {};

    for (const [key, a] of Object.entries(artifactRows(campaignId, set.id))) {
        art[key] = (
            await prisma.artifact.create({
                data: a as Prisma.ArtifactUncheckedCreateInput,
            })
        ).id;
    }

    const treeFor = async (
        race: string,
        branch: {
            levels?: Partial<Record<'basic' | 'advanced' | 'expert', string>>;
            outer: string[];
            middle?: string[];
        },
        racial?: { basic: string }
    ) => {
        const row = await prisma.skillTree.create({
            data: { campaignId, race, skills: {} },
        });

        const json = buildTreeJson({
            id: row.id,
            race,
            branches: [
                {
                    id: mainSkill.id,
                    name: mainSkill.name,
                    color: mainSkill.color,
                    ...branch,
                },
            ],
            racial,
        });

        await prisma.skillTree.update({
            where: { id: row.id },
            data: { skills: json as unknown as Prisma.InputJsonValue },
        });

        return row.id;
    };

    const dwarfTree = await treeFor('Дварф', {
        outer: [skills.rage, skills.undying, skills.ironSkin],
    });

    const elfTree = await treeFor(
        'Ельф',
        {
            levels: { basic: skills.hunterEye },
            outer: [skills.bleed, skills.secondWind],
        },
        { basic: skills.forestStep }
    );

    const levels = ['basic', 'advanced', 'expert'].map((l) =>
        branchLevelNodeId(mainSkill.id, l as 'basic')
    );

    const progress = (treeId: string, ids: string[]) => ({
        [treeId]: { unlockedSkills: [...levels, ...ids] },
    });

    const base = {
        campaignId,
        type: 'player',
        controlledBy: SIM_PLAYER.id,
        class: 'Fighter',
    };

    const chars = {
        thorin: await prisma.character.create({
            data: d20RowData({
                ...base,
                name: 'Торін',
                race: 'Дварф',
                level: 5,
                strength: 16,
                dexterity: 12,
                constitution: 16,
                armorClass: 16,
                initiative: 1,
            }),
        }),
        lyra: await prisma.character.create({
            data: d20RowData({
                ...base,
                class: 'Ranger',
                name: 'Ліра',
                race: 'Ельф',
                level: 4,
                morale: 2,
                dexterity: 18,
                armorClass: 14,
                initiative: 4,
            }),
        }),
        myron: await prisma.character.create({
            data: d20RowData({
                ...base,
                class: 'Wizard',
                name: 'Мирон',
                race: 'Людина',
                level: 3,
                morale: -2,
                intelligence: 17,
                armorClass: 12,
                initiative: 2,
                immunities: ['контроль'],
                knownSpells: [spell.id],
                spellSlots: { '1': { max: 2, current: 2 } },
            }),
        }),
    };

    for (const [id, tree, nodes] of [
        [
            chars.thorin.id,
            dwarfTree,
            [skills.rage, skills.undying, skills.ironSkin],
        ],
        [
            chars.lyra.id,
            elfTree,
            [skills.bleed, skills.secondWind, racialNodeId('basic')],
        ],
    ] as const)
        await prisma.skillTreeProgress.create({
            data: {
                characterId: id,
                progress: progress(tree, [...nodes]),
                version: 1,
            },
        });

    await prisma.characterInventory.create({
        data: {
            characterId: chars.thorin.id,
            equipped: { mainHand: art.sword, finger1: art.ring },
        },
    });
    await prisma.characterInventory.create({
        data: {
            characterId: chars.lyra.id,
            equipped: {
                mainHand: art.bow,
                neck: art.amulet,
                shoulders: art.cloak,
            },
        },
    });
    await prisma.characterInventory.create({
        data: {
            characterId: chars.myron.id,
            equipped: { mainHand: art.dagger },
        },
    });

    const units: Record<string, string> = {};

    for (const [key, { raceKey, ...u }] of Object.entries(UNITS)) {
        units[key] = (
            await prisma.unit.create({
                data: d20RowData({
                    campaignId,
                    ...u,
                    raceId: raceKey ? raceIds[raceKey] : null,
                }) as Prisma.UnitUncheckedCreateInput,
            })
        ).id;
    }

    const battle = await prisma.battleScene.create({
        data: {
            campaignId,
            name: 'Засідка в ущелині',
            status: 'prepared',
            participants: [
                {
                    id: chars.thorin.id,
                    type: ParticipantSourceType.CHARACTER,
                    side: 'ally',
                },
                {
                    id: chars.lyra.id,
                    type: ParticipantSourceType.CHARACTER,
                    side: 'ally',
                },
                {
                    id: chars.myron.id,
                    type: ParticipantSourceType.CHARACTER,
                    side: 'ally',
                },
                {
                    id: units.goblin,
                    type: ParticipantSourceType.UNIT,
                    side: 'enemy',
                    quantity: 2,
                },
                {
                    id: units.shaman,
                    type: ParticipantSourceType.UNIT,
                    side: 'enemy',
                },
                {
                    id: units.golem,
                    type: ParticipantSourceType.UNIT,
                    side: 'enemy',
                },
            ],
            currentRound: 1,
            currentTurnIndex: 0,
        },
    });

    return {
        campaignId,
        battleId: battle.id,
        spellId: spell.id,
        chars,
        units,
        art,
        setId: set.id,
    };
}

export type Ctx = Awaited<ReturnType<typeof seed>>;
