import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import { rollCastTest } from '@/lib/utils/battle/spell/cast/cast-test';
import { applyCastExtension } from '@/lib/utils/battle/spell/cast/extension';
import type { ChosenSpell } from '@/lib/utils/battle/spell/cast/state';
import type { CastSpellParams } from '@/lib/utils/battle/types/spell-process';
import { rollGroups } from '@/lib/utils/common/dice';
import type { Rng } from '@/lib/utils/common/rng';
import type {
    CastTestResult,
    RuleSystemTestedMagic,
} from '@/lib/utils/rules/systems/types';
import type { SpellMagic } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle-grid';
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
    overcastDamage: number;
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
    percentile?: RuleSystemTestedMagic;
}

export function prepareCastTest(input: PrepareCastTestInput): CastTestPhase {
    const { params, source, flow, readyCaster, rng, chosenLevel, percentile } =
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

    const rolled =
        percentile && spellMagic && !params.dryRun
            ? rollCastTest(
                  percentile,
                  {
                      caster: readyCaster,
                      spell: source,
                      magic: spellMagic,
                      rules: params.rules,
                      rng,
                      at: castCells[0],
                      targets: castCells,
                  },
                  params.castTest
              )
            : undefined;

    const test =
        rolled && percentile && params.ingredientUsed
            ? percentile.avertMiscast(rolled, {
                  name: readyCaster.basicInfo.name,
                  spell: input.spell.name,
              })
            : rolled;

    const extended = applyCastExtension(
        input.spell,
        input.targetIds,
        spellMagic
            ? percentile?.declaredExtension?.({
                  system: params.castTest?.system,
                  magic: spellMagic,
                  rules: params.rules,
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

    const overcastDice = test?.overcastDamage === undefined;

    const overcastSteps =
        test && overcastDice && spellMagic?.overcast === 'dice'
            ? test.overcastSteps
            : 0;

    const overcastDamage =
        test && (spellMagic?.overcast === 'dice' || spellMagic?.slBonus)
            ? (test.overcastDamage ?? 0)
            : 0;

    const def = spell.definition;

    const sides = params.dice?.sides ?? 0;

    const extraCount =
        overcastSteps > 0 && !def.fixedDice && sides > 0
            ? (def.upcastDice ?? 0) * overcastSteps
            : 0;

    return {
        spell,
        targetIds,
        test,
        settle:
            percentile && spellMagic && test
                ? { magic: percentile, spellMagic, cast: test }
                : undefined,
        extensionMessages: extended.messages,
        finalTargets,
        overcastDamage,
        castLevel:
            overcastSteps > 0 ? spell.level + overcastSteps : chosenLevel,
        extraRolls:
            extraCount > 0
                ? rollGroups([{ count: extraCount, size: sides }], rng)
                : [],
    };
}
