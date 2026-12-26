import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import { templateArea } from '@/lib/utils/battle/grid/areas/template';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { cellsOf } from '@/lib/utils/battle/grid/occupancy';
import type { ChosenSpell } from '@/lib/utils/battle/spell/cast/state';
import { rollCastTest } from '@/lib/utils/battle/spell/cast/steps/cast-test';
import { applyCastExtension } from '@/lib/utils/battle/spell/cast/steps/extension';
import type { CastSpellParams } from '@/lib/utils/battle/types/spell-process';
import { rollGroups } from '@/lib/utils/common/dice';
import type { Rng } from '@/lib/utils/common/rng';
import type {
    CastTestResult,
    RuleSystemTestedMagic,
} from '@/lib/utils/rules/systems/types';
import {
    degreeBonusOf,
    type SpellMagic,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export interface CastSettle {
    magic: RuleSystemTestedMagic;
    spellMagic: SpellMagic;
    cast: CastTestResult;
}

export interface CastTestPhase {
    spell: ChosenSpell;
    targetIds: string[];
    test?: CastTestResult;
    settle?: CastSettle;
    extensionMessages: LogLine[];
    finalTargets?: GridPoint[];
    extensionDamage: number;
    castLevel: number;
    extraRolls: number[];
}

export interface PrepareCastTestInput {
    params: CastSpellParams;
    source: CastSpellParams['spell'];
    spell: ChosenSpell;
    targetIds: string[];
    flow: ActionFlow;
    readyCaster: BattleParticipant;
    rng: Rng;
    chosenLevel: number;
    testRoll?: RuleSystemTestedMagic;
}

function castOccupants(
    { params, flow, readyCaster, spell }: PrepareCastTestInput,
    castCells: readonly GridPoint[]
): string[] {
    const def = spell.definition.targeting;

    const keys = new Set(castCells.map((c) => `${c.x},${c.y}`));

    const inArea =
        def.kind === 'template' && params.aim && flow.ctx.map
            ? templateArea(
                  flow.ctx.map,
                  flow.ps,
                  readyCaster,
                  def,
                  params.aim,
                  params.rules
              ).targets
            : flow.ps.filter((p) =>
                  cellsOf(p, gridOf(flow.ctx.map)).some((c) =>
                      keys.has(`${c.x},${c.y}`)
                  )
              );

    return inArea
        .filter((p) => p.basicInfo.id !== readyCaster.basicInfo.id)
        .map((p) => p.basicInfo.id);
}

export function prepareCastTest(input: PrepareCastTestInput): CastTestPhase {
    const { params, source, flow, readyCaster, rng, chosenLevel, testRoll } =
        input;

    const spellMagic = input.spell.definition.casting?.magic;

    const castCells = params.aim
        ? [params.aim]
        : params.targetIds.flatMap((id) => {
              const at = params.allParticipants.find(
                  (p) => p.basicInfo.id === id
              )?.battleData.position;

              return at ? [at] : [];
          });

    const occupants = castOccupants(input, castCells);

    const rolled =
        testRoll && spellMagic && !params.dryRun
            ? rollCastTest(
                  testRoll,
                  {
                      caster: readyCaster,
                      spell: source,
                      magic: spellMagic,
                      rules: params.rules,
                      rng,
                      at: castCells[0],
                      targets: castCells,
                      occupants,
                      participants: params.allParticipants,
                      map: params.map,
                      round: params.currentRound,
                      targeting: input.spell.definition.targeting,
                  },
                  params.castTest
              )
            : undefined;

    const test =
        rolled && testRoll && params.ingredientUsed
            ? testRoll.avert(rolled, {
                  name: readyCaster.basicInfo.name,
                  spell: input.spell.name,
              })
            : rolled;

    const extended = applyCastExtension(
        input.spell,
        input.targetIds,
        spellMagic
            ? testRoll?.declaredExtension?.({
                  system: params.castTest?.system,
                  magic: spellMagic,
                  rules: params.rules,
                  targeting: input.spell.definition.targeting,
              })
            : undefined,
        test?.extension,
        {
            caster: readyCaster,
            participants: flow.ps,
            rules: params.rules,
            aim: params.aim,
            map: flow.ctx.map,
        }
    );

    const { spell, targetIds } = extended;

    const finalTargets = extended.dropped
        ? targetIds.flatMap(
              (id) => findParticipant(flow.ps, id)?.battleData.position ?? []
          )
        : undefined;

    const extensionDice = test?.overcastDamage === undefined;

    const extensionSteps =
        test && extensionDice && spellMagic?.overcast === 'dice'
            ? test.overcastSteps
            : 0;

    const extensionDamage =
        test &&
        (spellMagic?.overcast === 'dice' ||
            (spellMagic && degreeBonusOf(spellMagic)))
            ? (test.overcastDamage ?? 0)
            : 0;

    const def = spell.definition;

    const sides = params.dice?.sides ?? 0;

    const extraCount =
        extensionSteps > 0 && !def.fixedDice && sides > 0
            ? (def.upcastDice ?? 0) * extensionSteps
            : 0;

    return {
        spell,
        targetIds,
        test,
        settle:
            testRoll && spellMagic && test
                ? { magic: testRoll, spellMagic, cast: test }
                : undefined,
        extensionMessages: extended.messages,
        finalTargets,
        extensionDamage,
        castLevel:
            extensionSteps > 0 ? spell.level + extensionSteps : chosenLevel,
        extraRolls:
            extraCount > 0
                ? rollGroups([{ count: extraCount, size: sides }], rng)
                : [],
    };
}
