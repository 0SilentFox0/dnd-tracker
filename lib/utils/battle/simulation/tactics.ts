import type { Spell } from '@prisma/client';

import {
    canAttackWithBound,
    hasPoolAttack,
} from '@/lib/utils/battle/attack/attacks-left';
import { openChecksOf } from '@/lib/utils/battle/checks/queue';
import { canPay } from '@/lib/utils/battle/economy/access';
import {
    ATTACK_COST,
    costOfAbility,
    costOfSpell,
} from '@/lib/utils/battle/economy/costs';
import type {
    MoveKind,
    SimMove,
    TacticView,
} from '@/lib/utils/battle/simulation/types';
import {
    flatEffects,
    isDamageEffect,
    optionInRange,
} from '@/lib/utils/battle/spell/cast/effect-queries';
import { casterSpellDice } from '@/lib/utils/battle/spell/numbers/caster-dice';
import { castChoice } from '@/lib/utils/battle/spell/pay/choice';
import { castResourceOf } from '@/lib/utils/battle/spell/pay/resource';
import { spellTargetingFor } from '@/lib/utils/battle/spell/spell-targeting';
import { toCastableSpell } from '@/lib/utils/battle/spell/to-castable';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import {
    bonusTargetCandidates,
    needsBonusTarget,
    usableAbilities,
} from '@/lib/utils/battle/view/dock/ability-options';
import { byName } from '@/lib/utils/common/format/text';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export const hp = (p: BattleParticipant) => p.combatStats.currentHp;

export const isStanding = (p: BattleParticipant) =>
    p.combatStats.status === 'active' && hp(p) > 0;

/** Answers every open check with the dice of the engine; undefined when there is none */
export function openCheckRolls(participants: readonly BattleParticipant[]) {
    const rolls = participants.flatMap((p) =>
        openChecksOf(p).map((c) => ({
            participantId: p.basicInfo.id,
            checkId: c.id,
            dice: 'auto' as const,
        }))
    );

    return rolls.length ? { rolls } : undefined;
}

/** The actor without the abilities it has already used this turn */
export const withoutAbilities = (
    actor: BattleParticipant,
    used: ReadonlySet<string>
): BattleParticipant =>
    used.size
        ? {
              ...actor,
              battleData: {
                  ...actor.battleData,
                  resolvedAbilities: actor.battleData.resolvedAbilities.filter(
                      (a) => !used.has(a.key)
                  ),
              },
          }
        : actor;

/** Null when the ability wants a target and there is none */
export function abilityTargets(
    actor: BattleParticipant,
    ability: ResolvedAbility,
    order: readonly BattleParticipant[],
    foes: BattleParticipant[]
): string[] | null {
    if (!needsBonusTarget(ability)) return [];

    const ratio = (p: BattleParticipant) =>
        hp(p) / Math.max(1, p.combatStats.maxHp);

    const picked = bonusTargetCandidates(
        ability,
        order.filter((p) => p.basicInfo.side === actor.basicInfo.side),
        foes,
        actor
    )
        .sort((a, b) => ratio(a) - ratio(b))
        .slice(0, ability.maxTargets ?? 1)
        .map((p) => p.basicInfo.id);

    return picked.length ? picked : null;
}

const castables = new WeakMap<Spell, CastableSpell>();

function castableOf(row: Spell): CastableSpell {
    let known = castables.get(row);

    if (!known) castables.set(row, (known = toCastableSpell(row)));

    return known;
}

/** A spell that would leave less than a quarter of the health is not paid for */
function affordable(
    actor: BattleParticipant,
    spell: CastableSpell,
    rules: Ruleset
): boolean {
    if (!canPay(actor, costOfSpell(spell.definition), rules)) return false;

    const resource = castResourceOf(rules, actor, spell);

    if (!resource) return true;

    const choice = castChoice(rules, spell);

    if (!resource.canCast(actor, choice).ok) return false;

    const left = hp(resource.spend(actor, choice));

    return left >= hp(actor) || left >= actor.combatStats.maxHp / 4;
}

function spellVictims(
    row: Spell,
    spell: CastableSpell,
    actor: BattleParticipant,
    foes: BattleParticipant[],
    order: BattleParticipant[]
): BattleParticipant[] {
    const targeting = spell.definition.targeting as {
        kind: string;
        side?: string;
        maxTargets?: number;
    };

    const sorted = [...foes].sort((a, b) => hp(a) - hp(b));

    if (targeting.kind === 'enemy')
        return sorted.slice(
            0,
            spellTargetingFor(order, actor.basicInfo.id, row).maxTargets
        );

    if (
        (targeting.kind === 'area' || targeting.kind === 'template') &&
        targeting.side === 'enemy'
    )
        return sorted.slice(0, targeting.maxTargets ?? 1);

    return targeting.kind === 'allEnemies' ? sorted : [];
}

/** The damage spell that pays off best on these foes */
export function damageSpell(
    actor: BattleParticipant,
    foes: BattleParticipant[],
    known: {
        spells: ReadonlyMap<string, Spell>;
        order: BattleParticipant[];
        rules: Ruleset;
    }
): { spell: Spell; targets: BattleParticipant[] } | null {
    let best: {
        spell: Spell;
        targets: BattleParticipant[];
        score: number;
    } | null = null;

    // equal scores: the pick must not depend on the random ids of the rows
    const rows = actor.spellcasting.knownSpells
        .flatMap((id) => known.spells.get(id) ?? [])
        .sort(byName);

    for (const row of rows) {
        const spell = castableOf(row);

        const { definition } = spell;

        if (
            definition.cost === 'reaction' ||
            definition.cost === 'long' ||
            definition.executionMode === 'manual' ||
            !flatEffects(definition.effects).some(isDamageEffect) ||
            !affordable(actor, spell, known.rules)
        )
            continue;

        const targets = spellVictims(row, spell, actor, foes, known.order);

        if (!targets.length) continue;

        const dice = casterSpellDice(
            actor,
            { dice: row.dice, groupId: row.groupId },
            known.rules
        );

        const save = definition.resolution.kind === 'save' ? 0.75 : 1;

        const score =
            dice.count * ((dice.sides + 1) / 2) * targets.length * save;

        if (!best || score > best.score) best = { spell: row, targets, score };
    }

    return best;
}

/** Some systems leave a fighter without health in the fight until a later blow ends it */
const isFighting = (p: BattleParticipant) =>
    p.combatStats.status === 'active';

const foesOf = ({ actor, order }: TacticView) =>
    order.filter(
        (p) => p.basicInfo.side !== actor.basicInfo.side && isFighting(p)
    );

function abilityMove(
    view: TacticView,
    foes: BattleParticipant[],
    trigger: 'bonusAction' | 'action'
): object | null {
    const { actor, order, round, rules } = view;

    // a hero's action goes to spells and weapons, a creature has limited acts of its own
    if (trigger === 'action' && actor.basicInfo.sourceType !== 'unit')
        return null;

    for (const ability of usableAbilities(actor, trigger, round)) {
        if (trigger === 'action' && !ability.limits?.perBattle) continue;

        if (!canPay(actor, costOfAbility(ability), rules)) continue;

        const targets = abilityTargets(actor, ability, order, foes);

        if (targets)
            return {
                participantId: actor.basicInfo.id,
                abilityKey: ability.key,
                targetParticipantIds: targets,
            };
    }

    return null;
}

function spellMove(view: TacticView, foes: BattleParticipant[]): object | null {
    const { actor, order, rules, spells } = view;

    const best = damageSpell(actor, foes, { spells, order, rules });

    if (!best) return null;

    const { effects } = castableOf(best.spell).definition;

    return {
        casterId: actor.basicInfo.id,
        spellId: best.spell.id,
        targetIds: best.targets.map((t) => t.basicInfo.id),
        diceRolls: [],
        ...(!optionInRange(effects, undefined) && { optionIndex: 0 }),
    };
}

function attackMove(
    view: TacticView,
    foes: BattleParticipant[]
): object | null {
    const { actor, rules } = view;

    const { attacks } = actor.battleData;

    // an extra attack bound to a weapon is lost on any other one
    const weapon =
        attacks.find((a) => canAttackWithBound(actor, a)) ??
        (hasPoolAttack(actor) || canPay(actor, ATTACK_COST, rules)
            ? attacks[0]
            : undefined);

    if (!weapon) return null;

    const weakest = [...foes].sort((a, b) => hp(a) - hp(b));

    const count =
        weapon.type === 'ranged'
            ? Math.max(1, actor.combatStats.maxTargets ?? 1)
            : 1;

    return {
        attackerId: actor.basicInfo.id,
        targetIds: weakest.slice(0, count).map((t) => t.basicInfo.id),
        attackId: weapon.id ?? weapon.name,
        serverRoll: true,
    };
}

const MOVES: [
    Exclude<MoveKind, 'check'>,
    (view: TacticView, foes: BattleParticipant[]) => object | null,
][] = [
    ['bonus', (view, foes) => abilityMove(view, foes, 'bonusAction')],
    ['ability', (view, foes) => abilityMove(view, foes, 'action')],
    ['spell', spellMove],
    ['attack', attackMove],
];

/** Checks first, then bonus abilities, a creature's limited ones, damage spells, the attack */
export function chooseMove(
    view: TacticView,
    refused: ReadonlySet<MoveKind>
): SimMove | null {
    const checks = openCheckRolls(view.order);

    if (checks && !refused.has('check')) return { kind: 'check', body: checks };

    const foes = foesOf(view);

    if (!isFighting(view.actor) || !foes.length) return null;

    for (const [kind, move] of MOVES) {
        if (refused.has(kind)) continue;

        const body = move(view, foes);

        if (body) return { kind, body };
    }

    return null;
}
