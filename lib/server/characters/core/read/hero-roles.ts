import { systemServerOf } from '@/lib/server/systems/lookup';
import type { HeroRoleReader } from '@/lib/server/systems/types';
import type { Ruleset } from '@/lib/utils/rules';
import type { HeroRole } from '@/types/characters/roster';

export async function loadHeroRoles(
    rules: Pick<Ruleset, 'system'>,
    campaignId: string,
    heroes: Parameters<HeroRoleReader>[0]['heroes']
): Promise<ReadonlyMap<string, HeroRole>> {
    const found = await Promise.all(
        (systemServerOf(rules).heroRoles ?? []).map((read) =>
            read({ campaignId, heroes })
        )
    );

    return new Map(found.flatMap((roles) => [...roles]));
}
