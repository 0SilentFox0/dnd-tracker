import { type Ruleset } from '@/lib/utils/battle/kit';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SpellMagicKind } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

export type CastPreview = {
    target: number;
    channelTarget: number;
    channelled: number;
    armourSl: number;
};

export function castPreviewOf(
    caster: BattleParticipant,
    rules: Ruleset,
    kind?: SpellMagicKind
): CastPreview | null {
    const raw = ruleSystemOf(rules).magic.tested?.castPreview(
        caster,
        kind,
        rules
    );

    return raw ? (raw as CastPreview) : null;
}
