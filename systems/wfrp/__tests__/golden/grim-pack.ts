import type { Artifact, Career, Feat, Race, Spell } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// before the pack is read: feats are parsed by the effect schemas of the installed modules
import '@/lib/test/install-systems';
import '@/lib/server/systems/registry';
import { toFeatData } from '@/lib/utils/feats/row';
import { type Ruleset, RulesetSchema } from '@/lib/utils/rules/schema';
import {
    CAREER_TIER_PARTS,
    careerTierKey,
} from '@/systems/wfrpcareers/rules/public';

export const CAMPAIGN = 'camp';

type PackRow = Record<string, unknown> & { name: string };

const read = <T = PackRow[]>(file: string): T =>
    JSON.parse(
        readFileSync(
            join(process.cwd(), 'data/templates/grim-d100', `${file}.json`),
            'utf8'
        )
    );

/** Pack rows refer to each other by name, so the name serves as the id */
const rowOf = <T>(row: PackRow, defaults: object = {}): T =>
    ({ id: row.name, ...defaults, ...row, campaignId: CAMPAIGN }) as T;

const careerOf = (row: PackRow) =>
    rowOf<Career>({
        name: row.name,
        icon: null,
        class: row.class,
        tiers: [1, 2, 3, 4].map((n) =>
            Object.fromEntries(
                CAREER_TIER_PARTS.map((part) => [
                    part,
                    row[careerTierKey(n, part)],
                ])
            )
        ),
    });

const profiles = new Map(
    read<{ race: string; profile: object }[]>('race-profiles').map((p) => [
        p.race,
        p.profile,
    ])
);

const units = read('units');

export const PACK = {
    races: read('races').map((r) =>
        rowOf<Race>(r, {
            icon: null,
            color: null,
            availableSkills: [],
            disabledSkills: [],
            spellSlotProgression: [],
            passiveAbility: null,
            abilities: [],
            choices: [],
            profile: profiles.get(String(r.slug)),
        })
    ),
    careers: read('careers').map(careerOf),
    feats: read('feats').map((r) =>
        rowOf<Feat>(r, {
            icon: null,
            prerequisite: {},
            repeatable: false,
            description: null,
            choices: [],
        })
    ),
    artifacts: read('artifacts').map((r) =>
        rowOf<Artifact>(r, {
            // an item reference holds no spaces
            id: r.slug,
            bonuses: {},
            modifiers: [],
            setId: null,
            icon: null,
            abilities: [],
        })
    ),
    spells: read('spells').map((r) =>
        rowOf<Spell>(r, {
            groupId: null,
            spellGroup: null,
            icon: null,
            resolution: { kind: 'auto' },
            raceModifiers: [],
        })
    ),
};

export const packUnit = (name: string) => units.find((u) => u.name === name)!;

export const FEATS_BY_ID = Object.fromEntries(
    PACK.feats.map((f) => [f.id, toFeatData(f)])
);

export const byId = <T extends { id: string }>(rows: readonly T[]) =>
    Object.fromEntries(rows.map((r) => [r.id, r]));

export const grimRules = (preset: 'canon5e' | 'legacy'): Ruleset =>
    RulesetSchema.parse({ ...read<object>('rules'), edition: { preset } });
