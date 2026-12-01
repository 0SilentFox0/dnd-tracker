import { AttackType } from '@/lib/constants/battle';
import { dynamicTextRef, textRef } from '@/lib/i18n/text-ref';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';
import {
    engagementJournal,
    foesOnAttack,
    isSurrounded,
} from '@/systems/wfrp/rules/combat/engagement';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { ACTION_SLOT } from '@/systems/wfrp/rules/slots';

export const surroundedNote = (ctx: ResolveAttackCtx) =>
    editionOf(ctx.rules).momentumModel === 'participant' &&
    attackKindOf(ctx.attack.type) === AttackType.MELEE &&
    isSurrounded(
        foesOnAttack(
            ctx.target,
            ctx.attacker,
            ctx.participants,
            ctx.map,
            engagementJournal(ctx.rules)
        )
    )
        ? [
              textRef('battleWfrp.log.targetSurrounded', {
                  name: ctx.target.basicInfo.name,
              }),
          ]
        : [];

const MOD_LINE_SKIPPED = new Set(['surrounded']);

export const modLines = (r: ResolvedAttack) =>
    (ACTION_SLOT.read(r.attackRoll.system)?.attack?.mods ?? [])
        .filter((m) => !MOD_LINE_SKIPPED.has(m.key))
        .map((m) =>
            textRef(
                m.sl === 0
                    ? 'battleWfrp.log.attackModFlat'
                    : 'battleWfrp.log.attackMod',
                {
                    mod: dynamicTextRef(`battleWfrp.attackMod.${m.key}`),
                    sl: m.sl > 0 ? `+${m.sl}` : `${m.sl}`,
                }
            )
        );
