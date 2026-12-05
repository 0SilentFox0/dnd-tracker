import { LOCATIONS } from '../combat/constants';
import { wfrpParticipantFields } from '../combat/participant';
import { editionOf } from '../edition';
import { AP_CAP } from '../equipment/constants';
import { PARTICIPANT_SLOT, type WfrpParticipantSlot } from '../slots';
import { traitAttack } from './attack-profile';
import { sizeStep, traitEntries } from './read';

import { type ExtractedAttack, type Ruleset } from '@/lib/utils/battle/kit';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { TraitSize } from '@/systems/wfrp/rules/trait-kinds';
import type { ResolvedAbility } from '@/types/abilities';

export function wfrpUnitBuild(
    row: { id: string; characteristics?: unknown },
    abilities: readonly ResolvedAbility[],
    rules?: Ruleset
): { fields: SystemSlot; attacks: ExtractedAttack[] } {
    const baseSlot = wfrpParticipantFields(row);

    const canonTraits = editionOf(rules).traitModel === 'canon';

    const entries = traitEntries(abilities);

    if (entries.length === 0) return { fields: baseSlot, attacks: [] };

    const base = PARTICIPANT_SLOT.read(baseSlot) as WfrpParticipantSlot;

    const ap = { ...base.stats.ap };

    let armoured = false;

    let ward: number | undefined;

    let size: TraitSize | undefined;

    const attacks: ExtractedAttack[] = [];

    for (const { ability, effect, index } of entries) {
        switch (effect.kind) {
            case 'wfrpArmour':
                armoured = true;
                for (const l of LOCATIONS) {
                    const v = effect[l];

                    if (typeof v === 'number')
                        ap[l] = Math.min(AP_CAP, Math.max(ap[l], v));
                }

                break;
            case 'wfrpWard':
                if (typeof effect.value === 'number' && !effect.vs)
                    ward = Math.min(ward ?? effect.value, effect.value);

                break;
                break;
            case 'wfrpSize':
                if (
                    size === undefined ||
                    sizeStep(effect.size) > sizeStep(size)
                )
                    size = effect.size;

                break;
            case 'wfrpAttack':
                attacks.push(
                    traitAttack(
                        `${row.id}-trait-${ability.key}-${index}`,
                        ability.name,
                        effect,
                        canonTraits ? base.stats : undefined
                    )
                );
                break;
        }
    }

    return {
        fields: PARTICIPANT_SLOT.write(
            {
                ...base,
                stats: {
                    ...base.stats,
                    ...(armoured && { ap }),
                    ...(ward !== undefined && { ward }),
                    ...(size !== undefined && { size }),
                },
            },
            baseSlot
        ),
        attacks,
    };
}
