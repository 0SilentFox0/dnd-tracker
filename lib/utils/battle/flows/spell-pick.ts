import type {
    SpellFlowState,
    SpellPick,
    SpellWidening,
} from './spell-flow-types';

import { textRef } from '@/lib/i18n/text-ref';
import { describeEffect } from '@/lib/utils/abilities/registry/effects';
import { isDying } from '@/lib/utils/battle/death-saves';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import {
    isMeasurable,
    isOnMap,
    participantDistance,
} from '@/lib/utils/battle/grid/occupancy';
import { wallsAllowSight } from '@/lib/utils/battle/grid/sight';
import {
    areaRadiusCells,
    feetToCells,
    templateArea,
} from '@/lib/utils/battle/grid/template';
import {
    isHostile,
    modeTargetHiddenText,
} from '@/lib/utils/battle/modes/engine';
import { isUp } from '@/lib/utils/battle/participant/state';
import {
    cellPushOf,
    fixedTeleportFeet,
    inputDiceOf,
} from '@/lib/utils/battle/spell/cast/effect-queries';
import { casterSpellDice } from '@/lib/utils/battle/spell/caster-dice';
import { casterPicksSlot } from '@/lib/utils/battle/spell/picks-slot';
import {
    type AimScene,
    SKILL_AREA_TEMPLATE,
    type SkillRadius,
    skillRadiusArea,
    type SpellChain,
    spellTargetingFor,
    spellWideningOf,
} from '@/lib/utils/battle/spell/spell-targeting';
import { matchesTargetFilter } from '@/lib/utils/battle/spell/target-filter';
import {
    inReachOf,
    spellHeals,
} from '@/lib/utils/battle/spell/targeting/healing';
import { resolveTargeting } from '@/lib/utils/battle/spell/targeting/values';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { cantripTier } from '@/lib/utils/spells/model/dice';
import type { TransformEffect } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';
import type { BookSpell } from '@/types/spells';

export const spellDefinition = (s: BookSpell) => ({
    dice: s.dice ?? 0,
    cost: s.cost ?? 'action',
    casting: s.casting,
    targeting: s.targeting ?? ({ kind: 'enemy' } as const),
    resolution: s.resolution ?? ({ kind: 'auto' } as const),
});

export const spellSpec = (s: BookSpell) => ({
    id: s.id,
    groupId: s.spellGroup?.id ?? null,
    level: s.level,
});

export function spellTargetSide(s: BookSpell | null): SpellPick['targetSide'] {
    const t = s ? spellDefinition(s).targeting : null;

    if (!t) return undefined;

    if (t.kind === 'allyDead') return 'dead';

    if (t.kind === 'ally' || t.kind === 'enemy') return t.kind;

    if (t.kind === 'area') return t.side;

    return t.kind === 'template' && t.side !== 'all' ? t.side : undefined;
}

const AUTO_TARGETING = [
    'self',
    'allAllies',
    'allAlliesDead',
    'allEnemies',
    'everyone',
];

const needsForm = (e: { kind: string }): e is TransformEffect => {
    if (e.kind !== 'transform') return false;

    const t = e as TransformEffect;

    return !t.unitId && !!(t.pick || t.options);
};

export function choiceOf(
    effects: NonNullable<BookSpell['spellEffects']>
): SpellPick['choice'] {
    for (const e of effects) {
        if (needsForm(e)) return { kind: 'unit', effect: e };

        if (e.kind === 'chooseOne') {
            const at = e.options.findIndex(needsForm);

            const option = e.options[at];

            if (option?.kind === 'transform')
                return { kind: 'unit', effect: option, onOption: at };
        }

        if (e.kind === 'grantSpell')
            return {
                kind: 'spell',
                maxLevel: e.maxLevel,
                ...(e.onOption !== undefined && { onOption: e.onOption }),
            };
    }

    return undefined;
}

function pickShape(args: {
    caster: BattleParticipant | null;
    s: BookSpell;
    rules: Pick<Ruleset, 'system'>;
    onMap: boolean;
    base: ReturnType<typeof spellTargetingFor>;
    opts: { castLevel?: number };
}) {
    const { caster, s, rules, onMap, base, opts } = args;

    const targeting = resolveTargeting(spellDefinition(s).targeting, caster);

    const extra =
        caster &&
        casterPicksSlot(caster, rules) &&
        opts.castLevel !== undefined &&
        s.upcastTargets
            ? s.upcastTargets *
              ruleSystemOf(rules).magic.upcast.steps(s.level, opts.castLevel)
            : 0;

    const skill =
        base.mode === 'single' && extra > 0
            ? { mode: 'area' as const, maxTargets: 1 + extra }
            : base;

    const skillRadius: SkillRadius | undefined =
        onMap &&
        base.mode === 'area' &&
        (targeting.kind === 'ally' || targeting.kind === 'enemy')
            ? { side: targeting.kind, maxTargets: base.maxTargets }
            : undefined;

    const chain: SpellChain | undefined =
        onMap && targeting.kind === 'area' && targeting.chain
            ? { side: targeting.side, maxTargets: targeting.maxTargets + extra }
            : undefined;

    const template =
        targeting.kind === 'template' && onMap
            ? {
                  shape: targeting.shape,
                  size: targeting.size,
                  ...(targeting.exact !== undefined && {
                      exact: targeting.exact,
                  }),
                  ...(targeting.hollow && { hollow: true }),
              }
            : skillRadius && SKILL_AREA_TEMPLATE;

    const shotCap =
        'projectiles' in targeting && targeting.projectiles
            ? targeting.kind === 'area'
                ? targeting.maxTargets + extra
                : s.level === 0 && caster
                  ? cantripTier(caster.abilities.level)
                  : 1
            : 0;

    const isMulti =
        !chain &&
        (targeting.kind === 'area' ||
            targeting.kind === 'template' ||
            shotCap > 1);

    const auto = AUTO_TARGETING.includes(targeting.kind);

    const targetMode: SpellPick['targetMode'] = template
        ? 'template'
        : auto
          ? 'none'
          : isMulti
            ? 'multi'
            : skill.mode === 'all'
              ? 'all'
              : skill.mode === 'area'
                ? 'multi'
                : 'single';

    const maxTargets = template
        ? undefined
        : shotCap > 1
          ? shotCap
          : isMulti && 'maxTargets' in targeting
            ? targeting.maxTargets + extra
            : skill.mode === 'area'
              ? skill.maxTargets
              : undefined;

    return {
        extra,
        skillRadius,
        chain,
        template,
        shotCap,
        auto,
        targetMode,
        maxTargets,
    };
}

export function buildSpellPick(
    order: BattleParticipant[],
    caster: BattleParticipant | null,
    s: BookSpell,
    rules: Pick<Ruleset, 'system'>,
    map: BattleMapConfig | null = null,
    opts: { castLevel?: number; castTest?: boolean } = {}
): SpellPick {
    const def = spellDefinition(s);

    const targeting = resolveTargeting(def.targeting, caster);

    const onMap = !!map && !!caster && isOnMap(caster);

    const base =
        caster && (targeting.kind === 'ally' || targeting.kind === 'enemy')
            ? spellTargetingFor(order, caster.basicInfo.id, spellSpec(s))
            : { mode: 'single' as const, maxTargets: 1 };

    const {
        skillRadius,
        chain,
        template,
        shotCap,
        auto,
        targetMode,
        maxTargets,
    } = pickShape({ caster, s, rules, onMap, base, opts });

    const teleportFeet = fixedTeleportFeet(
        s.spellEffects?.find((e) => e.kind === 'teleportSelf')
    );

    const targetRange = 'range' in targeting ? targeting.range : undefined;

    const range =
        teleportFeet === undefined
            ? targetRange
            : Math.min(targetRange ?? teleportFeet, teleportFeet);

    const dice = caster
        ? casterSpellDice(
              caster,
              {
                  dice: def.dice,
                  groupId: s.spellGroup?.id ?? null,
                  level: s.level,
                  dieSides: s.dieSides,
                  upcastDice: s.upcastDice,
                  fixedDice: s.fixedDice,
              },
              rules,
              opts.castLevel
          )
        : { count: def.dice, sides: 6 };

    const destination = cellPushOf(s.spellEffects ?? []);

    const passenger = s.spellEffects?.some(
        (e) => e.kind === 'teleportSelf' && e.passenger
    );

    const choose = s.spellEffects?.find((e) => e.kind === 'chooseOne');

    const input = inputDiceOf(s.spellEffects ?? []);

    const choice = choiceOf(s.spellEffects ?? []);

    return {
        spellId: s.id,
        level: s.level,
        targetMode,
        targetSide: spellTargetSide(s),
        maxTargets,
        ...(template && { template }),
        ...(template &&
            targeting.kind === 'template' &&
            targeting.zone && { zone: true }),
        ...(skillRadius && { skillRadius }),
        ...(chain && { chain }),
        ...(range !== undefined && { range }),
        ...('filter' in targeting &&
            targeting.filter && {
                filter: targeting.filter,
                ...(opts.castLevel !== undefined && {
                    castLevel: opts.castLevel,
                }),
            }),
        ...(destination &&
            onMap &&
            targetMode === 'single' && { destination: { feet: destination.feet } }),
        ...(spellHeals(s.spellEffects) && { heals: true }),
        ...(passenger && { passenger: true }),
        ...(choose && { options: choose.options.map(describeEffect) }),
        ...(choice && { choice }),
        needsSaves: def.resolution.kind === 'save' && !auto,
        ...(def.resolution.kind === 'attack' &&
            !auto && { needsAttackRolls: true }),
        ...(opts.castTest && { castTest: true }),
        ...(input && { inputDice: { ...input, sides: dice.sides } }),
        ...(s.grantKey &&
            s.hostSpellId && {
                inline: { spellId: s.hostSpellId, grantKey: s.grantKey },
            }),
        diceSlots: Array.from(
            { length: input ? 1 : dice.count * Math.max(1, shotCap) },
            () => dice.sides
        ),
    };
}

export function withInputCount(pick: SpellPick, count: number): SpellPick {
    const { inputDice } = pick;

    if (!inputDice) return pick;

    const n = Math.max(1, Math.min(inputDice.max, Math.floor(count) || 1));

    return {
        ...pick,
        diceSlots: Array.from({ length: n }, () => inputDice.sides),
    };
}

export function spellAimTargets(
    scene: AimScene,
    pick: SpellPick,
    aim: GridPoint
): BattleParticipant[] {
    if (pick.skillRadius)
        return skillRadiusArea(scene, pick.skillRadius, aim, pick.heals).targets;

    const targets = pick.template
        ? templateArea(
              scene.map,
              scene.participants,
              scene.caster,
              pick.template,
              aim,
              scene.rules,
              inReachOf(scene.caster, pick.heals, scene.map)
          ).targets
        : [];

    return targets.filter((p) =>
        matchesTargetFilter(
            p,
            pick.filter,
            { spellLevel: pick.level, castLevel: pick.castLevel },
            scene.rules,
            { caster: scene.caster, map: scene.map }
        )
    );
}

export function spellTargetCandidates(
    order: BattleParticipant[],
    caster: BattleParticipant | null,
    side: SpellPick['targetSide'],
    map?: BattleMapConfig | null
): BattleParticipant[] {
    return order.filter((p) => {
        if (!side || !caster) return isUp(p);

        const mine = !isHostile(map, caster, p);

        return side === 'dead'
            ? mine && !isUp(p)
            : (isUp(p) || (side === 'ally' && isDying(p))) &&
                  (side === 'ally' ? mine : !mine);
    });
}

export function spellTargetInRange(
    map: BattleMapConfig | null,
    caster: BattleParticipant | null,
    target: BattleParticipant,
    range: number | undefined,
    rules: Ruleset,
    participants?: BattleParticipant[]
): boolean {
    if (
        !map ||
        !caster ||
        !isMeasurable(caster) ||
        target.battleData.position === undefined
    )
        return true;

    const grid = gridOf(map);

    const inRange =
        range === undefined ||
        participantDistance(caster, target, grid) <= feetToCells(range, rules);

    return (
        inRange &&
        !modeTargetHiddenText(map, caster, [target], participants) &&
        wallsAllowSight(map, caster, target)
    );
}

export function spellSaveTargets(
    targets: BattleParticipant[],
    s: SpellFlowState,
    viewer: { isDM: boolean; userId: string | null }
): BattleParticipant[] {
    if (!s.pick?.needsSaves) return [];

    return targets.filter(
        (t) =>
            s.targetIds.includes(t.basicInfo.id) &&
            (viewer.isDM || t.basicInfo.controlledBy === viewer.userId)
    );
}

export function spellWidening(
    order: BattleParticipant[],
    caster: BattleParticipant | null,
    s: BookSpell,
    onMap: boolean
): SpellWidening | null {
    const { targeting } = spellDefinition(s);

    if (!caster || (targeting.kind !== 'ally' && targeting.kind !== 'enemy'))
        return null;

    const w = spellWideningOf(order, caster.basicInfo.id, spellSpec(s));

    if (w.mode === 'single') return null;

    const badge =
        w.mode === 'all'
            ? textRef(
                  targeting.kind === 'enemy'
                      ? 'battleWizards.flow.widening.allEnemy'
                      : 'battleWizards.flow.widening.allAlly'
              )
            : textRef('battleWizards.flow.widening.maxTargets', {
                  max: w.maxTargets,
              });

    const side = 2 * areaRadiusCells(SKILL_AREA_TEMPLATE.size) + 1;

    const source =
        w.source ?? textRef('battleWizards.flow.widening.defaultSource');

    return {
        badge,
        note:
            onMap && w.mode === 'area'
                ? textRef('battleWizards.flow.widening.noteArea', {
                      source,
                      badge,
                      side,
                  })
                : textRef('battleWizards.flow.widening.note', {
                      source,
                      badge,
                  }),
    };
}
