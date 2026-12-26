import { isCenteredTemplate } from '@/lib/utils/battle/grid/areas/template';
import { effectCover } from '@/lib/utils/battle/saves/cover';
import type { SpellCastState } from '@/lib/utils/battle/spell/cast/state';
import type { BattleParticipant } from '@/types/battle';

/** Cover against the spell being cast: an area placed on the map starts at its centre, the rest at the caster */
export function castCover(
    { flow, caster, spell }: SpellCastState,
    target: BattleParticipant
): number {
    const { targeting, resolution } = spell.definition;

    if ('ignoresCover' in resolution && resolution.ignoresCover) return 0;

    const { aim } = flow.ctx;

    return effectCover(
        flow.ctx,
        aim && targeting.kind === 'template' && isCenteredTemplate(targeting)
            ? [aim]
            : caster,
        target
    );
}
