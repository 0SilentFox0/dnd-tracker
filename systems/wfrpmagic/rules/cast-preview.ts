import { type Ruleset } from '@/lib/utils/battle/kit';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SpellMagic } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

export type CastPreview = {
    /** Absent without a spell: channelling alone has none */
    cn?: number;
    target: number;
    channelTarget: number;
    channelled: number;
    armourSl: number;
};

export function castPreviewOf(
    caster: BattleParticipant,
    rules: Ruleset,
    magic?: SpellMagic
): CastPreview | null {
    const raw = ruleSystemOf(rules).magic.tested?.castPreview(
        caster,
        magic,
        rules
    );

    return raw ? (raw as CastPreview) : null;
}
