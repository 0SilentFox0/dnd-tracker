import { SUMMON_COUNT_BOUNDS } from '@/lib/constants/spells/spells';
import { durationRounds } from '@/lib/utils/abilities/engine/core/formula/duration';
import type { SummonRequest } from '@/lib/utils/abilities/engine/core/types';
import { abilityModOf } from '@/lib/utils/battle/participant/ability-mod';
import { withCasterDc } from '@/lib/utils/battle/spell/cast/grants/ability';
import { spellAttackBonus } from '@/lib/utils/battle/spell/numbers/power';
import { resolveSummonScaling } from '@/lib/utils/battle/summon/scaling';
import { clamp } from '@/lib/utils/common/clamp';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type {
    SpellEffect,
    SummonInlineEffect,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { AnchoredZoneState } from '@/types/battle/grid';

interface SummonInlineInput {
    effects: SpellEffect[];
    caster: BattleParticipant;
    rules: Ruleset;
    spell: { id: string; name: string; level: number };
    castLevel: number;
    saveDc: number | undefined;
    dice?: string;
    round: number;
    castId: string;
    concentrationOf?: { casterId: string; castId: string };
    rng?: Rng;
}

const baseCount = (
    count: SummonInlineEffect['count'],
    caster: BattleParticipant
): number =>
    typeof count === 'number'
        ? count
        : Math.max(
              1,
              Math.floor(
                  clamp(
                      abilityModOf(caster, count.ability),
                      SUMMON_COUNT_BOUNDS[0],
                      SUMMON_COUNT_BOUNDS[1]
                  ) / (count.per ?? 1)
              )
          );

const isSummonInline = (e: SpellEffect): e is SummonInlineEffect =>
    e.kind === 'summonInline';

export function inlineSummonRequests({
    effects,
    caster,
    rules,
    spell,
    castLevel,
    saveDc,
    dice,
    round,
    castId,
    concentrationOf,
    rng,
}: SummonInlineInput): SummonRequest[] {
    const ownerId = caster.basicInfo.id;

    return effects.filter(isSummonInline).map((e) => {
        const rounds = durationRounds(e.duration, caster, rng);

        const extra = e.upcastEvery
            ? Math.floor(
                  Math.max(0, castLevel - spell.level) / e.upcastEvery
              ) * (e.upcastCount ?? 1)
            : 0;

        const zone: AnchoredZoneState | undefined = e.aura && {
            casterId: ownerId,
            spellId: spell.id,
            spellName: spell.name,
            ...(saveDc !== undefined && { dc: saveDc }),
            ...(dice && { dice }),
            radiusFeet: e.aura.radiusFeet,
            side: e.aura.side,
            ...(e.aura.onEnter && { onEnter: e.aura.onEnter }),
            ...(e.aura.onTurnStart && { onTurnStart: e.aura.onTurnStart }),
            ...(e.aura.onTurnEnd && { onTurnEnd: e.aura.onTurnEnd }),
            ...(e.aura.onEnter?.attack ||
            e.aura.onTurnStart?.attack ||
            e.aura.onTurnEnd?.attack
                ? { attackBonus: spellAttackBonus(caster, rules) }
                : {}),
        };

        const scaling = e.scaling
            ? resolveSummonScaling(e.scaling, {
                  caster,
                  slotLevel: castLevel,
                  spellLevel: spell.level,
                  spellDc: saveDc ?? 10,
                  spellAttack: spellAttackBonus(caster, rules),
              })
            : undefined;

        return {
            ownerId,
            count: baseCount(e.count, caster) + extra,
            spellId: spell.id,
            castId,
            expiresRound: round + rounds,
            ...(concentrationOf && { concentrationOf }),
            ...(scaling && { scaling }),
            inline: {
                name: e.name,
                size: e.size,
                ac: e.ac === 'spellDc' ? (saveDc ?? 10) : e.ac,
                hp: e.hp,
                ...(e.attacks && { attacks: e.attacks }),
                ...(e.multiattack && { multiattack: e.multiattack }),
                ...(e.speed && { speed: e.speed }),
                ...(e.abilities && {
                    abilities: e.abilities.map((a) => withCasterDc(a, saveDc)),
                }),
                ...(zone && { zone, zoneRounds: rounds }),
            },
        };
    });
}
