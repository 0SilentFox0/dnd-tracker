import type { Prisma } from '@prisma/client';

import { clericSpellNames, extraHeroSheets, upsertHero } from './heroes';
import type { DemoIds } from './ids';
import { json, named, type NamedRow, picked, targetId } from './lib';

import {
    DEMO_CAMPAIGN,
    DEMO_EPIC_BOON,
    DEMO_RULES,
    DEMO_SRD_TEMPLATE_KEY,
} from '@/data/example-demo-content';
import { CampaignKind, CampaignVisibility } from '@/lib/constants/campaigns';
import { prisma } from '@/lib/db';
import type { DemoSeedHook } from '@/lib/server/systems/types';
import {
    type Bundle,
    BUNDLE_TABLES,
    delegateOf,
} from '@/lib/server/templates/bundle';
import { exportCampaign } from '@/lib/server/templates/export-campaign';
import { importBundle } from '@/lib/server/templates/import-bundle';
import { templateLocaleWhere } from '@/lib/server/templates/locale-filter';
import { collectKeysAndStrings } from '@/lib/server/templates/remap-ids';
import { spellProfilesOf } from '@/lib/server/templates/spell-profiles';
import { baselineFromBundle } from '@/lib/server/templates/sync/hash';
import { profilesOf } from '@/lib/server/templates/unit-profiles';
import { templateKeyWhere } from '@/lib/utils/templates/registry';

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

/** Rows reachable from the seed ids through id references (a spell summons a unit, a unit casts spells); the importer rejects refs to rows outside the bundle. */
export function referenceClosure(
    rows: readonly NamedRow[],
    seedIds: ReadonlySet<string>
) {
    const byId = new Map(rows.map((row) => [row.id, row]));

    const used = new Set(seedIds);

    const queue = [...seedIds];

    while (queue.length > 0) {
        const row = byId.get(queue.pop() as string);

        if (!row) continue;

        for (const ref of collectKeysAndStrings(row))
            if (byId.has(ref) && !used.has(ref)) {
                used.add(ref);
                queue.push(ref);
            }
    }

    return used;
}

export async function removeUserCreatedRows(
    tx: Pick<Prisma.TransactionClient, 'character' | 'battleMap'>,
    campaignId: string,
    keepCharacterIds: string[]
) {
    await tx.character.deleteMany({
        where: { campaignId, id: { notIn: keepCharacterIds } },
    });
    await tx.battleMap.deleteMany({ where: { campaignId } });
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
        DEMO_EPIC_BOON,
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

/** The part of the SRD bundle a demo copy gets: every reference inside it must resolve inside it. */
export function demoBundleOf(
    sourceBundle: Bundle,
    hooks: readonly DemoSeedHook[]
): Bundle {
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

    const clericSpells = clericSpellNames.map((name) =>
        named(sourceBundle.spells as NamedRow[], name, 'spell')
    );

    const used = referenceClosure(
        [...sourceBundle.units, ...sourceBundle.spells] as NamedRow[],
        new Set(
            [...demoUnits, ...rangerSpells, ...clericSpells].map(({ id }) => id)
        )
    );

    const usedRows = <T>(rows: T[]) =>
        rows.filter((row) => used.has((row as NamedRow).id));

    return {
        ...sourceBundle,
        units: usedRows(sourceBundle.units),
        races: sourceBundle.races.map((race) =>
            removeMissingSpellChoices(race, used)
        ) as Bundle['races'],
        spells: usedRows(sourceBundle.spells),
        unitProfiles: profilesOf(sourceBundle, used),
        spellProfiles: spellProfilesOf(sourceBundle, used),
        ...Object.fromEntries(
            hooks.flatMap((hook) => hook.ownedTables).map((key) => [key, []])
        ),
    };
}

export async function copySrdLibraries(
    campaignId: string,
    userId: string,
    ids: DemoIds,
    hooks: readonly DemoSeedHook[]
) {
    const source = await prisma.campaign.findFirst({
        where: {
            kind: CampaignKind.TEMPLATE,
            visibility: CampaignVisibility.OFFICIAL,
            AND: [
                templateKeyWhere([DEMO_SRD_TEMPLATE_KEY]),
                templateLocaleWhere(),
            ],
        },
        select: { id: true, credits: true },
    });

    if (!source)
        throw new Error(
            `Official template “${DEMO_SRD_TEMPLATE_KEY}” was not found.`
        );

    const demoBundle = demoBundleOf(
        await exportCampaign(prisma, source.id),
        hooks
    );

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
            await removeUserCreatedRows(
                tx,
                campaignId,
                Object.values(ids.characters)
            );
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
            await tx.unitProfile.deleteMany({ where: { campaignId } });
            await tx.spellProfile.deleteMany({ where: { campaignId } });

            for (const table of [...BUNDLE_TABLES].reverse()) {
                await delegateOf(tx, table).deleteMany({
                    where: { campaignId },
                });
            }

            const imported = await importBundle(tx, campaignBundle, campaignId);

            const classEntry = rangerAtLevel20(demoBundle, imported.idMap);

            const soldier = targetId(
                demoBundle.backgrounds as NamedRow[],
                imported.idMap,
                'Soldier',
                'background'
            );

            const alert = targetId(
                demoBundle.feats as NamedRow[],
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
                    id: ids.characters.scout,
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

            for (const sheet of extraHeroSheets(
                demoBundle,
                imported.idMap,
                ids
            ))
                await upsertHero(tx, sheet, heroCtx);

            return {
                sourceId: source.id,
                unitCount: demoBundle.units.length,
                spellCount: demoBundle.spells.length,
                idMap: imported.idMap,
                bundle: demoBundle,
            };
        },
        { timeout: 120_000, maxWait: 10_000 }
    );
}
