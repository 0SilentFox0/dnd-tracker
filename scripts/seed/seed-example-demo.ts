#!/usr/bin/env tsx
import { SRD_RULES } from '../srd/lib/rules-preset';
import { clericSpellNames, extraHeroSheets, upsertHero } from './demo-heroes';
import {
    json,
    named,
    type NamedRow,
    picked,
    targetId,
} from './demo-seed-lib';
import { assertSeedTarget } from './seed-library-lib';

import '@/lib/utils/rules/systems/registry';
import {
    DEMO_CAMPAIGN,
    DEMO_GM_NOTES,
    DEMO_IDS,
    DEMO_SCENE_CONTENT,
} from '@/data/example-demo-content';
import {
    DEMO_ARTIFACT_SET,
    DEMO_ARTIFACTS,
    DEMO_QUESTS,
    DEMO_TRACKS,
    demoExtraPages,
} from '@/data/example-demo-extra';
import { CampaignKind, CampaignVisibility } from '@/lib/constants/campaigns';
import { prisma } from '@/lib/db';
import {
    type Bundle,
    BUNDLE_TABLES,
    delegateOf,
} from '@/lib/server/templates/bundle';
import { exportCampaign } from '@/lib/server/templates/export-campaign';
import { importBundle } from '@/lib/server/templates/import-bundle';
import { templateLocaleWhere } from '@/lib/server/templates/locale-filter';
import { baselineFromBundle } from '@/lib/server/templates/sync/hash';
import { AbilitiesSchema } from '@/lib/utils/abilities/schema/ability';
import { emptyMaze } from '@/lib/utils/battle/modes/maze/constants';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { templateKeyWhere } from '@/lib/utils/templates/registry';

const DEMO_RULES = RulesetSchema.parse({
    ...SRD_RULES,
    system: { key: 'dnd5e', modules: ['artifactsets'] },
});

const MAPS = {
    world: '/example-demo/maps/world.jpg',
    alderwake: '/example-demo/maps/alderwake.jpg',
    grove: '/example-demo/maps/grove.jpg',
    vault: '/example-demo/maps/vault.jpg',
    battle: '/battle-maps/demo-briarwood.jpg',
} as const;

const DEMO_UNIT_NAMES = [
    'Scout',
    'Guard Captain',
    'Priest Acolyte',
    'Treant',
    'Giant Wolf Spider',
    'Lich',
] as const;

function removeMissingSpellChoices(
    value: unknown,
    spellIds: ReadonlySet<string>
): unknown {
    if (Array.isArray(value))
        return value.map((item) => removeMissingSpellChoices(item, spellIds));

    if (!value || typeof value !== 'object') return value;

    return Object.fromEntries(
        Object.entries(value).map(([key, child]) => [
            key,
            key === 'spells' && Array.isArray(child)
                ? child.filter(
                      (spell) =>
                          !spell ||
                          typeof spell !== 'object' ||
                          !('spellId' in spell) ||
                          typeof spell.spellId !== 'string' ||
                          spellIds.has(spell.spellId)
                  )
                : removeMissingSpellChoices(child, spellIds),
        ])
    );
}

function rangerAtLevel20(bundle: Bundle, idMap: ReadonlyMap<string, string>) {
    const ranger = named(bundle.classes as NamedRow[], 'Ranger', 'class');

    const rangerId = idMap.get(ranger.id);

    if (!rangerId)
        throw new Error(
            'Could not map the SRD Ranger class into the demo campaign.'
        );

    const abilityScoreFeatId = targetId(
        bundle.feats as NamedRow[],
        idMap,
        'Ability Score Improvement',
        'feat'
    );

    const epicBoonId = targetId(
        bundle.feats as NamedRow[],
        idMap,
        'Boon of Fate',
        'feat'
    );

    const archeryId = targetId(
        bundle.feats as NamedRow[],
        idMap,
        'Archery',
        'feat'
    );

    const rangerSpells = (
        bundle.spells as Array<NamedRow & { lists?: string[]; level?: number }>
    )
        .filter(
            (spell) =>
                spell.lists?.includes('Ranger') && (spell.level ?? 0) <= 5
        )
        .slice(0, 15);

    if (rangerSpells.length !== 15)
        throw new Error(
            `Expected 15 prepared SRD Ranger spells; found ${rangerSpells.length}.`
        );

    const asi = (score: string, secondScore?: string) =>
        picked(abilityScoreFeatId, {
            'ability-score-increase': [
                { id: score },
                ...(secondScore ? [{ id: secondScore }] : [{ id: score }]),
            ],
        });

    const choices = {
        'prepared-spells': rangerSpells.map((spell) => ({
            id: idMap.get(spell.id) ?? spell.id,
        })),
        'fighting-style-2': [picked(archeryId)],
        'ability-score-improvement-4': [asi('dexterity')],
        'hunters-prey-3': [picked('colossus-slayer')],
        'defensive-tactics-7': [picked('multiattack-defense')],
        'ability-score-improvement-8': [asi('dexterity', 'wisdom')],
        'ability-score-improvement-12': [asi('wisdom')],
        'ability-score-improvement-16': [asi('wisdom')],
        'epic-boon-19': [
            picked(epicBoonId, {
                'ability-score-increase': [{ id: 'wisdom' }],
            }),
        ],
        'weapon-mastery-1': [{ id: 'longbow' }, { id: 'shortsword' }],
        'deft-explorer-2': [{ id: 'perception' }],
        'expertise-9': [{ id: 'nature' }, { id: 'stealth' }],
    };

    return {
        classId: rangerId,
        level: 20,
        choices,
    };
}

async function copySrdLibraries(campaignId: string, userId: string) {
    const source = await prisma.campaign.findFirst({
        where: {
            kind: CampaignKind.TEMPLATE,
            visibility: CampaignVisibility.OFFICIAL,
            AND: [templateKeyWhere(['srd-5.2']), templateLocaleWhere()],
        },
        select: { id: true, credits: true },
    });

    if (!source) throw new Error(`Official template “srd-5.2” was not found.`);

    const sourceBundle = await exportCampaign(prisma, source.id);

    const rangerSpells = (
        sourceBundle.spells as Array<
            NamedRow & { lists?: string[]; level?: number }
        >
    )
        .filter(
            (spell) =>
                spell.lists?.includes('Ranger') && (spell.level ?? 0) <= 5
        )
        .slice(0, 15);

    if (rangerSpells.length !== 15)
        throw new Error(
            `Expected 15 prepared SRD Ranger spells; found ${rangerSpells.length}.`
        );

    const demoUnits = DEMO_UNIT_NAMES.map((name) =>
        named(sourceBundle.units as NamedRow[], name, 'unit')
    );

    const battleSpellIds = new Set(
        demoUnits.flatMap((unit) => {
            const spellcasting = unit.spellcasting as
                | { spells?: Array<{ spellId?: string }> }
                | undefined;

            return (
                spellcasting?.spells?.flatMap((spell) =>
                    spell.spellId ? [spell.spellId] : []
                ) ?? []
            );
        })
    );

    const clericSpells = clericSpellNames.map((name) =>
        named(sourceBundle.spells as NamedRow[], name, 'spell')
    );

    const usedSpellIds = new Set([
        ...rangerSpells.map((spell) => spell.id),
        ...clericSpells.map((spell) => spell.id),
        ...battleSpellIds,
    ]);

    const demoBundle: Bundle = {
        ...sourceBundle,
        units: demoUnits as Bundle['units'],
        races: sourceBundle.races.map((race) =>
            removeMissingSpellChoices(race, usedSpellIds)
        ) as Bundle['races'],
        // Hero spells plus the spells referenced by the six seeded battle creatures.
        spells: (sourceBundle.spells as NamedRow[]).filter((spell) =>
            usedSpellIds.has(spell.id)
        ) as Bundle['spells'],
        artifacts: [],
    };

    const campaignBundle: Bundle = {
        ...demoBundle,
        settings: {
            ...demoBundle.settings,
            maxLevel: 20,
            allowPlayerEdit: false,
        },
        rules: DEMO_RULES,
    };

    return prisma.$transaction(
        async (tx) => {
            await tx.characterSkills.deleteMany({
                where: { character: { campaignId } },
            });
            await tx.character.updateMany({
                where: { campaignId },
                data: {
                    backgroundId: null,
                    classes: json([]),
                    feats: json([]),
                    knownSpells: json([]),
                    backgroundChoices: json({}),
                    backgroundFeatPicks: json({}),
                    raceChoices: json({}),
                },
            });
            await tx.campaignSourceSync.deleteMany({ where: { campaignId } });

            for (const table of [...BUNDLE_TABLES].reverse()) {
                await delegateOf(tx, table).deleteMany({
                    where: { campaignId },
                });
            }

            const imported = await importBundle(tx, campaignBundle, campaignId);

            const classEntry = rangerAtLevel20(demoBundle, imported.idMap);

            const soldier = targetId(
                sourceBundle.backgrounds as NamedRow[],
                imported.idMap,
                'Soldier',
                'background'
            );

            const alert = targetId(
                sourceBundle.feats as NamedRow[],
                imported.idMap,
                'Alert',
                'feat'
            );

            await tx.campaign.update({
                where: { id: campaignId },
                data: {
                    createdFromId: source.id,
                    maxLevel: 20,
                    rules: json(DEMO_RULES),
                    allowPlayerEdit: false,
                    credits: [DEMO_CAMPAIGN.credits, source.credits]
                        .filter(Boolean)
                        .join('\n\n'),
                },
            });
            await tx.campaignSourceSync.create({
                data: {
                    campaignId,
                    sourceCampaignId: source.id,
                    baseline: json(
                        baselineFromBundle(campaignBundle, imported.hashes)
                    ),
                },
            });

            const heroCtx = {
                campaignId,
                userId,
                rules: DEMO_RULES,
                maxLevel: 20,
            };

            await upsertHero(
                tx,
                {
                    id: DEMO_IDS.characters.scout,
                    name: 'Lark, trail scout',
                    race: 'Human',
                    background: 'Soldier',
                    backgroundId: soldier,
                    entry: classEntry,
                    subclassName: 'Hunter',
                    scores: {
                        strength: 12,
                        dexterity: 20,
                        constitution: 14,
                        intelligence: 10,
                        wisdom: 20,
                        charisma: 8,
                    },
                    armorClass: 17,
                    initiative: 5,
                    savingThrows: { strength: true, dexterity: true },
                    skills: {
                        athletics: true,
                        intimidation: true,
                        nature: true,
                        perception: true,
                        stealth: true,
                        animalHandling: true,
                    },
                    spellcastingAbility: 'wisdom',
                    knownSpells: classEntry.choices['prepared-spells'].map(
                        (spell) => spell.id
                    ),
                    languages: ['Common', 'Elvish', 'Dwarvish'],
                    backgroundChoices: json({
                        'ability-scores': [
                            { id: 'dexterity' },
                            { id: 'dexterity' },
                            { id: 'constitution' },
                        ],
                        'gaming-set': [{ id: 'dice-set' }],
                    }),
                    raceChoices: json({
                        skillful: [{ id: 'animalHandling' }],
                        versatile: [{ id: alert }],
                    }),
                },
                heroCtx
            );

            for (const sheet of extraHeroSheets(demoBundle, imported.idMap))
                await upsertHero(tx, sheet, heroCtx);

            return {
                sourceId: source.id,
                unitCount: demoBundle.units.length,
                spellCount: demoBundle.spells.length,
                artifactCount: demoBundle.artifacts.length,
                idMap: imported.idMap,
                bundle: demoBundle,
            };
        },
        { timeout: 120_000, maxWait: 10_000 }
    );
}

async function seed(userId: string) {
    const otherDemoCampaigns = await prisma.campaign.count({
        where: { kind: CampaignKind.DEMO, id: { not: DEMO_IDS.campaign } },
    });

    if (otherDemoCampaigns > 0) {
        throw new Error(
            `Found ${otherDemoCampaigns} other Demo campaign(s); refusing to delete customer data.`
        );
    }

    const fields = {
        dmUserId: userId,
        ...DEMO_CAMPAIGN,
        maxLevel: 20,
        rules: json(DEMO_RULES),
        allowPlayerEdit: false,
        kind: CampaignKind.DEMO,
        visibility: 'official',
        status: 'active',
        locale: 'en',
    };

    const campaign = await prisma.campaign.upsert({
        where: { id: DEMO_IDS.campaign },
        create: {
            id: DEMO_IDS.campaign,
            inviteCode: 'EXAMPLE-DEMO-5E',
            ...fields,
        },
        update: fields,
    });

    const srd = await copySrdLibraries(campaign.id, userId);

    const unitId = (name: string) =>
        targetId(srd.bundle.units as NamedRow[], srd.idMap, name, 'unit');

    const unitParticipants = (
        rows: Array<{ name: string; side: 'ally' | 'enemy'; quantity?: number }>
    ) =>
        rows.map((row) => ({
            id: unitId(row.name),
            type: 'unit',
            side: row.side,
            ...(row.quantity && { quantity: row.quantity }),
        }));

    await prisma.$transaction(async (tx) => {
        // Demo-owned seed data is rebuilt as one transaction. Other campaign content is untouched.
        await tx.acquaintance.deleteMany({
            where: { campaignId: campaign.id },
        });
        await tx.scenarioPage.deleteMany({
            where: { campaignId: campaign.id },
        });
        await tx.slideDeck.deleteMany({ where: { campaignId: campaign.id } });
        await tx.battleScene.deleteMany({ where: { campaignId: campaign.id } });
        await tx.worldMap.deleteMany({ where: { campaignId: campaign.id } });
        await tx.campaignTrack.deleteMany({
            where: {
                id: {
                    in: [
                        DEMO_IDS.tracks.ambience,
                        ...DEMO_TRACKS.map((track) => track.id),
                    ],
                },
            },
        });
        await tx.campaignTrack.createMany({
            data: [
                {
                    id: DEMO_IDS.tracks.ambience,
                    title: '1 hour of Ambient Fantasy Music | Enchanted Forest',
                    youtubeId: 'uHD_AnjCRtc',
                },
                ...DEMO_TRACKS,
            ].map((track, index) => ({
                ...track,
                campaignId: campaign.id,
                kind: 'youtube',
                url: `https://www.youtube.com/watch?v=${track.youtubeId}`,
                sortOrder: index,
            })),
        });
        await tx.quest.deleteMany({ where: { campaignId: campaign.id } });
        await tx.artifact.deleteMany({ where: { campaignId: campaign.id } });
        await tx.artifactSet.deleteMany({
            where: { campaignId: campaign.id },
        });

        const world = await tx.worldMap.create({
            data: {
                id: DEMO_IDS.maps.world,
                campaignId: campaign.id,
                name: 'Briarwood and Alderwake',
                imageUrl: MAPS.world,
                width: 1398,
                height: 1080,
                fogEnabled: false,
                revealRadius: 1,
            },
        });

        await tx.worldLayer.create({
            data: {
                id: DEMO_IDS.layers.paths,
                mapId: world.id,
                name: 'Hidden paths',
                color: '#82a69a',
                visibility: 'all',
                sortOrder: 0,
            },
        });

        const points = await Promise.all([
            tx.worldMarker.create({
                data: {
                    id: DEMO_IDS.markers.village,
                    mapId: world.id,
                    kind: 'point',
                    x: 0.22,
                    y: 0.62,
                    name: 'Alderwake',
                    icon: 'home',
                    alwaysVisible: true,
                    sortOrder: 0,
                    dmNote: 'Ivo and Tamsin offer the first clues.',
                },
            }),
            tx.worldMarker.create({
                data: {
                    id: DEMO_IDS.markers.grove,
                    mapId: world.id,
                    kind: 'point',
                    x: 0.56,
                    y: 0.43,
                    name: 'Listening Grove',
                    icon: 'tree',
                    alwaysVisible: true,
                    sortOrder: 1,
                    dmNote: 'Three listening bowls guard the gate.',
                },
            }),
            tx.worldMarker.create({
                data: {
                    id: DEMO_IDS.markers.vault,
                    mapId: world.id,
                    kind: 'point',
                    x: 0.82,
                    y: 0.24,
                    name: 'Root Vault',
                    icon: 'mountain',
                    alwaysVisible: true,
                    sortOrder: 2,
                    dmNote: 'A shifting maze leads to the Warden.',
                },
            }),
        ]);

        await tx.worldMarker.createMany({
            data: [
                {
                    id: DEMO_IDS.markers.zoneNorth,
                    mapId: world.id,
                    kind: 'zone',
                    x: 0.42,
                    y: 0.2,
                    polygon: json([
                        [0.08, 0.12],
                        [0.58, 0.08],
                        [0.54, 0.34],
                        [0.12, 0.4],
                    ]),
                    name: 'Northwood',
                    color: '#52715a',
                    sortOrder: 3,
                    alwaysVisible: true,
                },
                {
                    id: DEMO_IDS.markers.zoneSouth,
                    mapId: world.id,
                    kind: 'zone',
                    x: 0.48,
                    y: 0.73,
                    polygon: json([
                        [0.1, 0.57],
                        [0.48, 0.52],
                        [0.64, 0.88],
                        [0.16, 0.91],
                    ]),
                    name: 'Silver Creek',
                    color: '#82a69a',
                    sortOrder: 4,
                    alwaysVisible: true,
                },
                {
                    id: DEMO_IDS.markers.zoneRidge,
                    mapId: world.id,
                    kind: 'zone',
                    x: 0.79,
                    y: 0.25,
                    polygon: json([
                        [0.62, 0.1],
                        [0.95, 0.08],
                        [0.93, 0.42],
                        [0.66, 0.4],
                    ]),
                    name: 'Thornridge',
                    color: '#a8745a',
                    sortOrder: 5,
                    alwaysVisible: true,
                },
                {
                    id: DEMO_IDS.markers.zoneMarsh,
                    mapId: world.id,
                    kind: 'zone',
                    x: 0.78,
                    y: 0.71,
                    polygon: json([
                        [0.6, 0.55],
                        [0.92, 0.52],
                        [0.9, 0.9],
                        [0.66, 0.88],
                    ]),
                    name: 'Hollow Marsh',
                    color: '#7a8f5a',
                    sortOrder: 6,
                    alwaysVisible: true,
                },
                {
                    id: DEMO_IDS.markers.crossing,
                    mapId: world.id,
                    kind: 'point',
                    x: 0.34,
                    y: 0.56,
                    name: 'Old Stone Crossing',
                    icon: 'landmark',
                    layerId: DEMO_IDS.layers.paths,
                    alwaysVisible: true,
                    sortOrder: 7,
                    description: 'Moss-covered stones where Silver Creek bends.',
                },
                {
                    id: DEMO_IDS.markers.tower,
                    mapId: world.id,
                    kind: 'point',
                    x: 0.45,
                    y: 0.5,
                    name: 'Ruined Bell Tower',
                    icon: 'castle',
                    layerId: DEMO_IDS.layers.paths,
                    alwaysVisible: true,
                    sortOrder: 8,
                    description: 'A cracked bell still hangs in the tower.',
                },
            ],
        });
        for (const [index, marker] of points.entries()) {
            const [name, imageUrl] = [
                ['Alderwake', MAPS.alderwake],
                ['Listening Grove', MAPS.grove],
                ['Root Vault', MAPS.vault],
            ][index] as [string, string];

            const dimensions = [
                [736, 823],
                [3000, 3256],
                [613, 792],
            ][index] as [number, number];

            await tx.worldMap.create({
                data: {
                    id: [
                        DEMO_IDS.maps.alderwake,
                        DEMO_IDS.maps.grove,
                        DEMO_IDS.maps.vault,
                    ][index],
                    campaignId: campaign.id,
                    parentMarkerId: marker.id,
                    name,
                    imageUrl,
                    width: dimensions[0],
                    height: dimensions[1],
                    fogEnabled: false,
                },
            });
        }

        const heroIds = Object.values(DEMO_IDS.characters);

        const at = (marker: { x: number; y: number }) => ({
            mapId: world.id,
            ...marker,
        });

        const village = at({ x: 0.22, y: 0.62 });

        const crossing = at({ x: 0.34, y: 0.56 });

        const tower = at({ x: 0.45, y: 0.5 });

        const grove = at({ x: 0.56, y: 0.43 });

        const hoursAgo = (hours: number) =>
            new Date(Date.now() - hours * 3_600_000);

        await tx.worldSession.deleteMany({
            where: { campaignId: campaign.id },
        });
        await tx.worldSession.create({
            data: {
                id: DEMO_IDS.session,
                campaignId: campaign.id,
                name: 'Session 1 · The road to the grove',
                description: 'From Alderwake across the creek to the Listening Grove.',
                color: '#d3b060',
                startedAt: hoursAgo(8),
            },
        });

        const step = (
            hours: number,
            kind: 'enter' | 'travel' | 'rest',
            from: ReturnType<typeof at> | null,
            to: ReturnType<typeof at>,
            toMarkerId: string | null,
            rest = 'none'
        ) => ({
            campaignId: campaign.id,
            mapId: world.id,
            sessionId: DEMO_IDS.session,
            characterIds: heroIds,
            ...(from && { from: json(from) }),
            to: json(to),
            toMarkerId,
            rest,
            kind,
            byUserId: userId,
            createdAt: hoursAgo(hours),
        });

        await tx.worldTravelLog.createMany({
            data: [
                step(6, 'enter', null, village, DEMO_IDS.markers.village),
                step(5, 'travel', village, crossing, DEMO_IDS.markers.crossing),
                step(4, 'travel', crossing, tower, DEMO_IDS.markers.tower, 'short'),
                step(3, 'travel', tower, grove, DEMO_IDS.markers.grove),
                step(1, 'rest', grove, grove, null, 'long'),
            ],
        });
        await tx.worldPosition.createMany({
            data: heroIds.map((characterId, index) => ({
                characterId,
                campaignId: campaign.id,
                mapId: world.id,
                x: grove.x + (index % 2 ? 0.012 : -0.012),
                y: grove.y + (index < 2 ? -0.012 : 0.012),
            })),
        });
        await tx.worldNote.createMany({
            data: [
                {
                    markerId: DEMO_IDS.markers.village,
                    authorUserId: userId,
                    characterId: DEMO_IDS.characters.scout,
                    visibility: 'public',
                    text: 'Ivo Pell the bellmaker can lend a tuning pin. Ask about the missing fourth note.',
                },
                {
                    markerId: DEMO_IDS.markers.grove,
                    authorUserId: userId,
                    characterId: DEMO_IDS.characters.rogue,
                    visibility: 'public',
                    text: 'Three bowls by the gate: droplet, leaf, mountain. Silver moss grows toward the broken fork.',
                },
            ],
        });
        await tx.quest.createMany({
            data: DEMO_QUESTS.map(({ objectives: _objectives, ...quest }) => ({
                ...quest,
                campaignId: campaign.id,
            })),
        });
        await tx.questObjective.createMany({
            data: DEMO_QUESTS.flatMap((quest) =>
                quest.objectives.map((objective, index) => ({
                    questId: quest.id,
                    title: objective.title,
                    completed: objective.completed,
                    visible: !(quest.id === DEMO_IDS.quests.warden && index === 1),
                    sortOrder: index,
                }))
            ),
        });
        await tx.artifactSet.create({
            data: {
                id: DEMO_ARTIFACT_SET.id,
                campaignId: campaign.id,
                name: DEMO_ARTIFACT_SET.name,
                description: DEMO_ARTIFACT_SET.description,
                abilities: json(AbilitiesSchema.parse(DEMO_ARTIFACT_SET.abilities)),
            },
        });
        await tx.artifact.createMany({
            data: DEMO_ARTIFACTS.map((artifact) => ({
                ...artifact,
                campaignId: campaign.id,
                abilities: json(AbilitiesSchema.parse(artifact.abilities)),
            })),
        });

        const wildfire = {
            kind: 'hazard' as const,
            label: 'Wildfire',
            damage: { dice: '1d6', type: 'fire' },
        };

        const roots = { kind: 'difficult' as const, label: 'Thick roots' };

        const groveMap = {
            cols: 15,
            rows: 21,
            background: MAPS.battle,
            opacity: 0.05,
            weather: 'embers',
            terrain: {
                ...Object.fromEntries(
                    ['7:7', '5:9', '7:9', '9:9', '7:11'].map((key) => [
                        key,
                        wildfire,
                    ])
                ),
                ...Object.fromEntries(
                    ['2:13', '4:13', '4:15', '11:13', '11:15', '12:15', '12:16', '5:16'].map(
                        (key) => [key, roots]
                    )
                ),
            },
        };

        const heroParticipants = heroIds.map((id) => ({
            id,
            type: 'character',
            side: 'ally',
        }));

        const mazeMap = {
            cols: 9,
            rows: 12,
            background: MAPS.battle,
            opacity: 0.05,
            maze: {
                ...emptyMaze('medium'),
                exit: { x: 8, y: 6 },
                walls: [
                    '3:0:e',
                    '3:1:e',
                    '3:2:e',
                    '3:3:e',
                    '6:4:e',
                    '6:5:e',
                    '6:6:e',
                    '1:8:s',
                    '2:8:s',
                    '3:8:s',
                    '5:9:e',
                    '5:10:e',
                ],
                teleports: [
                    [
                        { x: 5, y: 10 },
                        { x: 7, y: 2 },
                    ],
                ],
                fog: ['4:5', '4:6'],
                dark: false,
            },
        };

        await tx.battleScene.createMany({
            data: [
                {
                    id: DEMO_IDS.battles.grove,
                    campaignId: campaign.id,
                    name: 'Briar Warden at the Listening Grove',
                    description:
                        'A standard encounter: silence the damaged fork, defend the clearing, or calm the guardian.',
                    status: 'prepared',
                    participants: json([
                        ...heroParticipants,
                        ...unitParticipants([
                            { name: 'Scout', side: 'ally' },
                            { name: 'Guard Captain', side: 'ally' },
                            { name: 'Priest Acolyte', side: 'ally' },
                            { name: 'Treant', side: 'enemy' },
                            {
                                name: 'Giant Wolf Spider',
                                side: 'enemy',
                                quantity: 2,
                            },
                        ]),
                    ]),
                    map: json(groveMap),
                    rules: json(DEMO_RULES),
                },
                {
                    id: DEMO_IDS.battles.maze,
                    campaignId: campaign.id,
                    name: 'The Root Vault Labyrinth',
                    description:
                        'A maze-mode encounter with a marked exit, echo passages and two linked teleports.',
                    status: 'prepared',
                    participants: json([
                        ...heroParticipants.slice(0, 2),
                        ...unitParticipants([
                            { name: 'Scout', side: 'ally' },
                            { name: 'Lich', side: 'enemy' },
                        ]),
                    ]),
                    map: json(mazeMap),
                    rules: json(DEMO_RULES),
                },
            ],
        });

        const pageRows = [
            {
                id: DEMO_IDS.pages.scene,
                campaignId: campaign.id,
                kind: 'scene',
                arc: 'The Bell Beneath Briarwood',
                title: 'The Bell Beneath Briarwood',
                subtitle:
                    'A 5e adventure of listening, roots and second chances',
                status: 'ready',
                sortOrder: 0,
                content: json(DEMO_SCENE_CONTENT),
                searchText:
                    'Alderwake Ivo Tamsin listening grove three bowls Briar Warden maze Root Vault',
            },
            {
                id: DEMO_IDS.pages.notes,
                campaignId: campaign.id,
                kind: 'note',
                arc: 'The Bell Beneath Briarwood',
                title: 'GM notes · running the one-shot',
                subtitle: 'Pacing, NPC cues and alternate outcomes',
                status: 'ready',
                sortOrder: 1,
                content: json(DEMO_GM_NOTES),
                searchText: 'GM notes NPC pacing Warden outcomes',
            },
        ];

        const spellId = (name: string) =>
            targetId(srd.bundle.spells as NamedRow[], srd.idMap, name, 'spell');

        const extraPages = demoExtraPages({ unit: unitId, spell: spellId }).map(
            ({ content, ...page }) => ({
                ...page,
                campaignId: campaign.id,
                arc: 'The Bell Beneath Briarwood',
                status: 'ready',
                content: json(content),
            })
        );

        await tx.scenarioPage.createMany({ data: [...pageRows, ...extraPages] });
        await tx.slideDeck.create({
            data: {
                id: DEMO_IDS.deck,
                campaignId: campaign.id,
                title: 'Listening Grove · music and map',
                scenarioPageId: DEMO_IDS.pages.scene,
                slides: json([
                    {
                        id: 'grove-slide',
                        imageUrl: MAPS.grove,
                        title: 'The listening bowls',
                        caption: 'Sound the notes: droplet, leaf, mountain.',
                        trackId: DEMO_IDS.tracks.ambience,
                    },
                    {
                        id: 'grove-puzzle',
                        imageUrl: MAPS.grove,
                        title: 'Three-tone gate',
                        kind: 'puzzle',
                        puzzle: {
                            cut: 'organic',
                            count: 12,
                            seed: 5321,
                            imageWidth: 3000,
                            imageHeight: 3256,
                        },
                        trackId: DEMO_IDS.tracks.ambience,
                    },
                ]),
            },
        });
        await tx.slideDeck.create({
            data: {
                id: DEMO_IDS.deckRoad,
                campaignId: campaign.id,
                title: 'Alderwake and the road',
                scenarioPageId: DEMO_IDS.pages.road,
                slides: json([
                    {
                        id: 'road-village',
                        imageUrl: MAPS.alderwake,
                        title: 'Alderwake',
                        caption: 'Three bell ropes, no bells.',
                        trackId: DEMO_IDS.tracks.campfire,
                    },
                    {
                        id: 'road-world',
                        imageUrl: MAPS.world,
                        title: 'Briarwood and the creek',
                        caption: 'The road runs from the village to the grove.',
                        trackId: DEMO_IDS.tracks.campfire,
                    },
                    {
                        id: 'road-tower',
                        imageUrl: MAPS.vault,
                        title: 'The ruined bell tower',
                        caption: 'A cracked bell and fresh tuning marks.',
                        trackId: DEMO_IDS.tracks.whisper,
                    },
                ]),
            },
        });
        await tx.acquaintance.createMany({
            data: [
                {
                    id: DEMO_IDS.acquaintances.mara,
                    campaignId: campaign.id,
                    kind: 'npc',
                    name: 'Mara Venn',
                    description:
                        'A patient trail keeper who can read the old listening marks.',
                    sourcePageId: DEMO_IDS.pages.scene,
                    sourceSectionId: DEMO_IDS.sections.grove,
                },
                {
                    id: DEMO_IDS.acquaintances.ivo,
                    campaignId: campaign.id,
                    kind: 'npc',
                    name: 'Ivo Pell',
                    description:
                        'A blunt, kind bellmaker who knows the old three-note rhyme.',
                    sourcePageId: DEMO_IDS.pages.scene,
                    sourceSectionId: DEMO_IDS.sections.village,
                },
                {
                    id: DEMO_IDS.acquaintances.tamsin,
                    campaignId: campaign.id,
                    kind: 'npc',
                    name: 'Tamsin Reed',
                    description:
                        'An eager courier who saw lanterns move against the wind.',
                    sourcePageId: DEMO_IDS.pages.scene,
                    sourceSectionId: DEMO_IDS.sections.village,
                },
            ],
        });
    });

    console.info(`Seeded one shared Demo campaign: ${campaign.id}`);
}

async function main() {
    const userId = process.argv[2];

    const allowRemote = process.argv.includes('--allow-remote');

    const expectedHost = process.argv
        .find((arg) => arg.startsWith('--expected-host='))
        ?.slice('--expected-host='.length);

    if (!userId)
        throw new Error(
            'Usage: pnpm seed:example-demo <existing-user-id> [--allow-remote --expected-host=<production-db-host>]'
        );

    const host = assertSeedTarget(process.env.DATABASE_URL, allowRemote);

    if (
        allowRemote &&
        (process.env.VERCEL_ENV !== 'production' ||
            !expectedHost ||
            host !== expectedHost)
    ) {
        throw new Error(
            'Remote seeding requires Vercel production environment and an exact --expected-host match.'
        );
    }

    if (
        !(await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true },
        }))
    )
        throw new Error(`User ${userId} does not exist`);

    console.info(`${allowRemote ? 'Production' : 'Local'} database: ${host}`);
    await seed(userId);
}

main()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
