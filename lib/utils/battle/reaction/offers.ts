import type {
    ReactionOffer,
    ReactionOption,
    ReactionTriggerInfo,
} from './types';

import {
    findParticipant,
    isActive,
    resolvedAbilitiesOf,
} from '@/lib/utils/abilities/engine/core/participants';
import { withinLimits } from '@/lib/utils/abilities/engine/core/run/usage';
import { reactionsOf } from '@/lib/utils/battle/actions/access';
import {
    slotLevelsFor,
    usableGrant,
} from '@/lib/utils/battle/counter/eligibility';
import { cellsOf, footprintDistance, isOnMap } from '@/lib/utils/battle/grid';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { wallsAllowSight } from '@/lib/utils/battle/grid/reach/sight';
import {
    controlledByDm,
    type DmIds,
} from '@/lib/utils/battle/participant/control/control-ownership';
import { castChoice, isFree } from '@/lib/utils/battle/spell/pay/choice';
import { layerOf } from '@/lib/utils/battle/spell/pay/reader';
import { spellLimitBlock } from '@/lib/utils/battle/spell/source/limits';
import { resolveTargeting } from '@/lib/utils/battle/spell/targeting/values';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

export interface ReactionOffersArgs {
    info: ReactionTriggerInfo;
    participants: BattleParticipant[];
    spells: ReadonlyMap<string, CastableSpell>;
    rules: Ruleset;
    map: BattleMapConfig | null | undefined;
    round: number;
    dmUserIds: DmIds;
}

const ADJACENT_FT = 5;

/** Null = no map or someone off it, i.e. treated as within range */
export function feetBetween(
    a: BattleParticipant,
    b: BattleParticipant,
    map: BattleMapConfig | null | undefined,
    rules: Ruleset
): number | null {
    if (!map || !isOnMap(a) || !isOnMap(b)) return null;

    const grid = gridOf(map);

    return (
        footprintDistance(cellsOf(a, grid), cellsOf(b, grid), grid) *
        cellFeetOf(rules)
    );
}

/** Null = no map or the participant is off it */
export function feetToCells(
    p: BattleParticipant,
    cells: readonly GridPoint[],
    map: BattleMapConfig | null | undefined,
    rules: Ruleset
): number | null {
    if (!map || !isOnMap(p) || cells.length === 0) return null;

    const grid = gridOf(map);

    return (
        footprintDistance(cellsOf(p, grid), [...cells], grid) *
        cellFeetOf(rules)
    );
}

const within = (feet: number | null, range: number | undefined): boolean =>
    feet === null || range === undefined || feet <= range;

/** Who may react to this hit or damage, and what the reaction is aimed at */
function reactionChecks(
    info: ReactionOffersArgs['info'],
    target: BattleParticipant,
    attacker: BattleParticipant
) {
    const whoseOk = (
        p: BattleParticipant,
        whose: 'self' | 'ally' | undefined
    ): boolean => {
        const kind = whose ?? 'self';

        if (kind === 'self') return p.basicInfo.id === target.basicInfo.id;

        return (
            info.on === 'hitAgainst' &&
            p.basicInfo.id !== target.basicInfo.id &&
            p.basicInfo.side === target.basicInfo.side
        );
    };

    const kindOk = (attackKind: string | undefined) =>
        info.on !== 'hitAgainst' ||
        !attackKind ||
        attackKind === info.attackKind;

    const subjectFor = (whose: 'self' | 'ally' | undefined) =>
        info.on === 'damageTaken' || (whose ?? 'self') === 'self'
            ? attacker
            : target;

    return { whoseOk, kindOk, subjectFor };
}

type OfferContext = ReactionOffersArgs & ReturnType<typeof reactionChecks>;

function abilityOptionsFor(
    offer: OfferContext,
    p: BattleParticipant
): ReactionOption[] {
    const { info, map, rules, round, whoseOk, kindOk, subjectFor } = offer;

    return resolvedAbilitiesOf(p).flatMap((ability): ReactionOption[] => {
        const t = ability.trigger;

        if (
            t?.event !== 'reaction' ||
            t.on !== info.on ||
            !whoseOk(p, t.whose) ||
            !kindOk(t.attackKind) ||
            !withinLimits(p, ability, round)
        )
            return [];

        const reach =
            t.rangeFt ??
            ((t.whose ?? 'self') === 'ally' ? ADJACENT_FT : undefined);

        if (
            reach !== undefined &&
            !within(feetBetween(p, subjectFor(t.whose), map, rules), reach)
        )
            return [];

        return [
            {
                id: `ability:${ability.key}`,
                kind: 'ability',
                abilityKey: ability.key,
                slotLevels: [],
                label: ability.name,
            },
        ];
    });
}

function spellOptionsFor(
    offer: OfferContext,
    p: BattleParticipant
): ReactionOption[] {
    const { info, participants, spells, map, rules, round } = offer;

    const { whoseOk, kindOk, subjectFor } = offer;

    return [...spells.values()].flatMap((spell): ReactionOption[] => {
        const on = spell.definition.casting?.reactionOn;

        if (
            spell.definition.cost !== 'reaction' ||
            on?.on !== info.on ||
            !whoseOk(p, on.whose) ||
            !kindOk(on.attackKind) ||
            spellLimitBlock(
                p,
                spell.id,
                spell.definition.casting?.limits,
                round
            )
        )
            return [];

        const targeting = resolveTargeting(spell.definition.targeting, p);

        const range = 'range' in targeting ? targeting.range : undefined;

        const castTarget = targeting.kind === 'self' ? p : subjectFor(on.whose);

        if (!within(feetBetween(p, castTarget, map, rules), range)) return [];

        const base = {
            id: `spell:${spell.id}`,
            kind: 'spell' as const,
            spellId: spell.id,
            label: spell.name,
        };

        const hasGrant = (p.spellcasting.grants ?? []).some(
            (g) => g.spellId === spell.id && !g.inline
        );

        const grant = hasGrant
            ? usableGrant(p, spell, {
                  round,
                  participants,
                  rules,
              })
            : undefined;

        if (grant)
            return [
                {
                    ...base,
                    ...(grant.key && { grantKey: grant.key }),
                    slotLevels: [],
                },
            ];

        if (!p.spellcasting.knownSpells.includes(spell.id)) return [];

        const layer = layerOf(p);

        if (
            layer
                ? isFree(layer, castChoice(rules, spell))
                : spell.level === 0
        )
            return [{ ...base, slotLevels: [] }];

        const slotLevels = slotLevelsFor(p, spell, rules);

        return slotLevels.length > 0 ? [{ ...base, slotLevels }] : [];
    });
}

export function reactionOffers(args: ReactionOffersArgs): ReactionOffer[] {
    const { info, participants, rules, map, dmUserIds } = args;

    if (info.on === 'hitAgainst' && !ruleSystemOf(rules).combat.rejudgeHit)
        return [];

    const attacker = findParticipant(participants, info.attackerId);

    const target = findParticipant(participants, info.targetId);

    if (!attacker || !target || !isActive(attacker)) return [];

    const blocker = reactionsOf(rules).blocker;

    const offer = { ...args, ...reactionChecks(info, target, attacker) };

    return participants.flatMap((p) => {
        if (
            !isActive(p) ||
            p.basicInfo.id === attacker.basicInfo.id ||
            blocker(p, rules) !== null ||
            (map && !wallsAllowSight(map, p, attacker, cellFeetOf(rules)))
        )
            return [];

        const options = [
            ...abilityOptionsFor(offer, p),
            ...spellOptionsFor(offer, p),
        ];

        return options.length > 0
            ? [
                  {
                      reactorId: p.basicInfo.id,
                      dm: controlledByDm(p, dmUserIds),
                      options,
                  },
              ]
            : [];
    });
}
