import { describe, expect, it } from 'vitest';

import { CONTENT_KINDS } from '@/lib/constants/content-kinds';
import { BUNDLE_TABLES } from '@/lib/server/templates/bundle';
import { SYNC_TABLE_SCOPES } from '@/lib/utils/rules/systems/content-tables';

const MAIN_ORDER = [
    'spellGroups',
    'races',
    'classes',
    'feats',
    'careers',
    'backgrounds',
    'units',
    'spells',
    'mainSkills',
    'skills',
    'skillTrees',
    'artifactSets',
    'artifacts',
    'tracks',
];

const MAIN_BUNDLE = [
    ['spellGroups', 'SpellGroup', 'spellGroup'],
    ['races', 'Race', 'race'],
    ['classes', 'GameClass', 'gameClass'],
    ['feats', 'Feat', 'feat'],
    ['careers', 'Career', 'career'],
    ['backgrounds', 'Background', 'background'],
    ['units', 'Unit', 'unit'],
    ['spells', 'Spell', 'spell'],
    ['mainSkills', 'MainSkill', 'mainSkill'],
    ['skills', 'Skill', 'skill'],
    ['skillTrees', 'SkillTree', 'skillTree'],
    ['artifactSets', 'ArtifactSet', 'artifactSet'],
    ['artifacts', 'Artifact', 'artifact'],
    ['tracks', 'CampaignTrack', 'campaignTrack'],
];

describe('content order pin (Q7)', () => {
    it('content table order is unchanged by Q7', () => {
        expect([...SYNC_TABLE_SCOPES]).toEqual(MAIN_ORDER);
    });

    it('bundle tables keep order, model and delegate', () => {
        expect(
            BUNDLE_TABLES.map((t) => [t.key, t.model, t.delegate])
        ).toEqual(MAIN_BUNDLE);
    });

    it('a table comes after every table its rows refer to', () => {
        const keys = BUNDLE_TABLES.map((t) => t.key);

        const early = BUNDLE_TABLES.flatMap((t) =>
            Object.values(t.fks)
                .filter(
                    (target) =>
                        !!target && keys.indexOf(target) > keys.indexOf(t.key)
                )
                .map((target) => `${t.key} -> ${target}`)
        );

        expect(early).toEqual([]);
    });

    it('CONTENT_KINDS is unchanged', () => {
        expect([...CONTENT_KINDS]).toEqual([
            'units',
            'races',
            'classes',
            'feats',
            'backgrounds',
            'careers',
            'spells',
            'spell-groups',
            'main-skills',
            'skills',
            'artifacts',
            'artifact-sets',
            'tracks',
        ]);
    });
});
