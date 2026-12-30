import type { SpellPick, SpellWidening } from './flow-types';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { describeEffect } from '@/lib/utils/abilities/registry/effects';
import { areaRadiusCells } from '@/lib/utils/battle/grid/areas/template';
import { isOnMap } from '@/lib/utils/battle/grid/occupancy';
import {
    cellPushOf,
    fixedTeleportFeet,
    inputDiceOf,
} from '@/lib/utils/battle/spell/cast/effect-queries';
import { casterSpellDice } from '@/lib/utils/battle/spell/numbers/caster-dice';
import { casterPicksSlot } from '@/lib/utils/battle/spell/source/picks-slot';
import {
    SKILL_AREA_TEMPLATE,
    type SkillRadius,
    type SpellChain,
    spellTargetingFor,
    spellWideningOf,
} from '@/lib/utils/battle/spell/spell-targeting';
import { spellHeals } from '@/lib/utils/battle/spell/targeting/healing';
import { stretchTargeting } from '@/lib/utils/battle/spell/targeting/stretch';
import { resolveTargeting } from '@/lib/utils/battle/spell/targeting/values';
import { hasSaves } from '@/lib/utils/rules/saves';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { CastExtension } from '@/lib/utils/rules/systems/types';
import { cantripTier } from '@/lib/utils/spells/model/dice';
import type {
    CastTargeting,
    TransformEffect,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { BookSpell } from '@/types/content/spells';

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

interface PickOptions {
    castLevel?: number;
    castTest?: boolean;
    /** `layerRollDue` of this cast says the player rolls */
    layerRoll?: boolean;
    extension?: CastExtension;
}

function pickShape(args: {
    caster: BattleParticipant | null;
    s: BookSpell;
    rules: Pick<Ruleset, 'system'>;
    onMap: boolean;
    targeting: CastTargeting;
    base: ReturnType<typeof spellTargetingFor>;
    opts: PickOptions;
}) {
    const { caster, s, rules, onMap, targeting, base, opts } = args;

    const upcast =
        caster &&
        casterPicksSlot(caster, rules, s) &&
        opts.castLevel !== undefined &&
        s.upcastTargets
            ? s.upcastTargets *
              ruleSystemOf(rules).magic.upcast.steps(s.level, opts.castLevel)
            : 0;

    const extra = upcast + (opts.extension?.extraTargets ?? 0);

    const picked = targeting.kind === 'ally' || targeting.kind === 'enemy';

    const skill =
        picked && base.mode !== 'all' && extra > 0
            ? { mode: 'area' as const, maxTargets: base.maxTargets + extra }
            : base;

    const skillRadius: SkillRadius | undefined =
        onMap && base.mode === 'area' && picked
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
        skillRadius,
        chain,
        template,
        shotCap,
        auto,
        targetMode,
        maxTargets,
    };
}

const pickDice = (
    caster: BattleParticipant | null,
    s: BookSpell,
    def: ReturnType<typeof spellDefinition>,
    rules: Pick<Ruleset, 'system'>,
    castLevel: number | undefined
) =>
    caster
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
              castLevel
          )
        : { count: def.dice, sides: 6 };

export function buildSpellPick(
    order: BattleParticipant[],
    caster: BattleParticipant | null,
    s: BookSpell,
    rules: Pick<Ruleset, 'system'>,
    map: BattleMapConfig | null = null,
    opts: PickOptions = {}
): SpellPick {
    const def = spellDefinition(s);

    const targeting = stretchTargeting(
        resolveTargeting(def.targeting, caster),
        opts.extension
    );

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
    } = pickShape({ caster, s, rules, onMap, targeting, base, opts });

    const teleportFeet = fixedTeleportFeet(
        s.spellEffects?.find((e) => e.kind === 'teleportSelf')
    );

    const targetRange = 'range' in targeting ? targeting.range : undefined;

    const range =
        teleportFeet === undefined
            ? targetRange
            : Math.min(targetRange ?? teleportFeet, teleportFeet);

    const dice = pickDice(caster, s, def, rules, opts.castLevel);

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
        needsSaves: !auto && def.resolution.kind === 'save' && hasSaves(rules),
        ...(def.resolution.kind === 'attack' &&
            !auto && { needsAttackRolls: true }),
        ...(opts.layerRoll && { layerRoll: true }),
        ...(opts.castTest && {
            castTest: true,
            reach: {
                targets: chain ? 1 : (maxTargets ?? 1),
                ...(onMap && range !== undefined && { range }),
                ...(template && { size: template.size }),
            },
        }),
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
