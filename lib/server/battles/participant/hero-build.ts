import { systemServerOf } from '@/lib/server/systems/lookup';
import type { SystemHeroServer } from '@/lib/server/systems/types';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { HeroBuild, HeroBuildRefs } from '@/lib/utils/rules/systems/types';

export interface LoadedHeroBuild {
    build: HeroBuild;
    refs: HeroBuildRefs;
}

/** What the campaign's system makes of the stored picks; null = its heroes have no build */
export async function loadHeroBuild(
    input: Parameters<SystemHeroServer['loadBuildRefs']>[0]
): Promise<LoadedHeroBuild | null> {
    const { character, race, rules } = input;

    const { heroBuild } = ruleSystemOf(rules);

    const { hero } = systemServerOf(rules);

    if (!heroBuild || !hero) return null;

    const refs = await hero.loadBuildRefs(input);

    return { refs, build: heroBuild.resolve({ character, race, refs, rules }) };
}
