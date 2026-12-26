import { describe } from 'vitest';

import { expectLabelKeys } from '../test/label-keys';

import { DM_SECTIONS } from '@/lib/constants/campaign/campaigns';
import {
    ARMOR_CATEGORIES,
    ArtifactRarity,
    ArtifactSlot,
    ITEM_KINDS,
    ITEM_REST_VALUES,
} from '@/lib/constants/content/artifacts';
import type { Namespace } from '@/lib/i18n/config';
import { CHOICE_KINDS, FEAT_TYPES } from '@/systems/d20/constants/choices';
import { CLASS_CASTERS } from '@/systems/d20/constants/classes';
import { MAIN_SKILL_ROLES } from '@/systems/skilltrees/constants/main-skills';

const dmPaths = DM_SECTIONS.map((s) => s.path);

const REGISTRY: Array<[Namespace, string, readonly string[]]> = [
    ['feats', 'types', FEAT_TYPES],
    ['skills', 'mainSkills.roles', MAIN_SKILL_ROLES],
    ['classes', 'casters', CLASS_CASTERS],
    ['artifacts', 'rarity', Object.values(ArtifactRarity)],
    ['artifacts', 'slots', Object.values(ArtifactSlot)],
    ['artifacts', 'armor.categories', ARMOR_CATEGORIES],
    ['artifacts', 'item.rest', ITEM_REST_VALUES],
    ['artifacts', 'item.kinds', ITEM_KINDS],
    ['choices', 'kinds', CHOICE_KINDS],
    ['common', 'dmSections', dmPaths],
    [
        'dashboard',
        'sections',
        DM_SECTIONS.filter((s) => s.tile !== 'none').flatMap((s) => [
            `${s.path}.title`,
            `${s.path}.subtitle`,
        ]),
    ],
];

describe('label registries have translations', () => {
    for (const [ns, prefix, values] of REGISTRY)
        expectLabelKeys(ns, prefix, values);
});
