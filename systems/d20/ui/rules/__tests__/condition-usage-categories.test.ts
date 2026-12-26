import { expect, it } from 'vitest';

import { usageCategories } from '@/systems/d20/ui/rules/condition-usage-categories';
import type { ConditionUsage } from '@/types/campaign/campaigns';

const usage = {
    battles: [],
    spells: [],
    units: [],
    skills: [],
    artifacts: [],
    artifactSets: [],
    classes: [],
    backgrounds: [],
    races: [],
    feats: [],
    statusEffects: [],
} as ConditionUsage;

it('module tables stand between the core ones in bundle order', () => {
    expect(usageCategories(usage).map((c) => [c.key, c.label, c.path])).toEqual([
        ['spells', 'usageSpells', 'spells'],
        ['units', 'usageUnits', 'units'],
        ['skills', 'usageSkills', 'skills'],
        ['artifacts', 'usageArtifacts', 'artifacts'],
        ['classes', 'usageClasses', 'classes'],
        ['backgrounds', 'usageBackgrounds', 'backgrounds'],
        ['artifactSets', 'usageArtifactSets', 'artifact-sets'],
        ['races', 'usageRaces', 'races'],
        ['feats', 'usageFeats', 'feats'],
        ['statusEffects', 'usageStatusEffects', null],
    ]);
});

it('skips module tables the usage payload does not report', () => {
    const { artifactSets: _omit, ...rest } = usage;

    expect(
        usageCategories(rest as unknown as ConditionUsage).some(
            (c) => c.key === 'artifactSets'
        )
    ).toBe(false);
});
