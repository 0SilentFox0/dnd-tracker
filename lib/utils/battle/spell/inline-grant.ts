import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant, SpellGrant } from '@/types/battle';

export function isGrantLive(
    grant: SpellGrant,
    round: number,
    ps: BattleParticipant[],
    rules: Ruleset
): boolean {
    return (
        (grant.expiresRound === undefined || round <= grant.expiresRound) &&
        ruleSystemOf(rules).magic.sustain.anchorLive(ps, grant.concentrationOf)
    );
}

export const peekInlineGrant = (
    ps: BattleParticipant[],
    casterId: string,
    data: { spellId: string; grantKey?: string }
): SpellGrant | undefined =>
    data.grantKey
        ? findParticipant(ps, casterId)?.spellcasting.grants?.find(
              (g) =>
                  g.key === data.grantKey &&
                  g.spellId === data.spellId &&
                  g.inline
          )
        : undefined;

export function withInlineDefinition(
    spell: CastableSpell,
    grant: SpellGrant
): CastableSpell {
    const { inline } = grant;

    if (!inline) return spell;

    const {
        targeting,
        resolution,
        dice,
        dieSides,
        addAbilityMod,
        damageBonus,
        perObjectFeet,
        moveSummonFeet,
        teleportSelf,
        effects,
    } = inline;

    return {
        ...spell,
        name: typeof grant.label === 'string' ? grant.label : spell.name,
        level: 0,
        definition: {
            executionMode: 'native',
            dice,
            cost: grant.castCost ?? 'action',
            targeting,
            resolution,
            effects: [
                ...effects,
                ...(moveSummonFeet
                    ? [{ kind: 'moveSummon' as const, feet: moveSummonFeet }]
                    : []),
                ...(teleportSelf ? [{ kind: 'teleportSelf' as const }] : []),
            ],
            raceModifiers: [],
            fixedDice: true,
            ...(dieSides && { dieSides }),
            ...(addAbilityMod && { addAbilityMod }),
            ...(damageBonus !== undefined && { damageBonus }),
            ...(perObjectFeet && { perObjectFeet }),
        },
    };
}

export function pruneDeadInlineGrants(
    p: BattleParticipant,
    round: number,
    ps: BattleParticipant[],
    rules: Ruleset
): BattleParticipant {
    const grants = p.spellcasting.grants ?? [];

    const dead = grants.filter(
        (g) => g.inline && !isGrantLive(g, round, ps, rules)
    );

    if (dead.length === 0) return p;

    const pools = Object.fromEntries(
        Object.entries(p.battleData.pools ?? {}).filter(
            ([key]) => !dead.some((g) => g.pool === key)
        )
    );

    const usage = Object.fromEntries(
        Object.entries(p.battleData.abilityUsage ?? {}).filter(
            ([key]) => !dead.some((g) => g.pool === key)
        )
    );

    return {
        ...p,
        spellcasting: {
            ...p.spellcasting,
            grants: grants.filter((g) => !dead.includes(g)),
        },
        battleData: { ...p.battleData, pools, abilityUsage: usage },
    };
}
