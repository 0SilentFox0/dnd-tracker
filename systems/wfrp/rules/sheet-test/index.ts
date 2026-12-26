import { withCharMods } from '../characteristics/char-stats';
import { skillTarget, value } from '../characteristics/derive';
import { foldCharacteristics } from '../characteristics/fold';
import { readCharacteristics } from '../characteristics/keys';
import { selfTestMod } from '../conditions/test-mod';
import { editionOf } from '../edition';
import {
    type PercentileTestResult,
    resolvePercentileTest,
} from '../percentile/resolve';
import { powerForced, softenerOf } from '../percentile/session-power';
import { unitsSlOf } from '../percentile/units-sl';
import { skillDef } from '../skills/catalog';
import { acceptsWfrpSheetTest, refOf, type WfrpTestBody } from './body';
import { wfrpExtraOf } from './extra';
import { sheetModifiers } from './modifiers';
import { sheetResult } from './result';
import { fortuneInputOf, fortuneToSpend, powerToSpend } from './spend';

import { API_ERRORS } from '@/lib/constants/api-errors';
import type {
    SheetTestInput,
    SheetTestResult,
} from '@/lib/utils/rules/systems/types';
import { ContentError } from '@/lib/utils/systems-kit/rules';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { fateSpendsOn } from '@/systems/wfrp/rules/combat/crit/fate';
import {
    applyFortune,
    forcedOf,
} from '@/systems/wfrp/rules/percentile/fortune/fortune';

export { acceptsWfrpSheetTest } from './body';

function sheetTarget(
    c: ReturnType<typeof readCharacteristics>,
    body: WfrpTestBody,
    t: SheetTestInput['t']
): { label: string; target: number } {
    if ('characteristic' in body)
        return {
            label: t(`gameTerms.characteristics.${body.characteristic}.label`),
            target: value(c, body.characteristic),
        };

    const skill = skillTarget(c, body.skill, body.spec);

    if (!skill) throw new ContentError(API_ERRORS.ROLL_KIND_MISMATCH, 400);

    if (!skill.trained)
        throw new ContentError(WFRP_ERRORS.SKILL_UNTRAINED, 409);

    const fixed = skillDef(body.skill)?.spec === 'fixed';

    return {
        label:
            t(`gameTerms.wfrpSkills.${body.skill}`) +
            (body.spec
                ? ` (${fixed ? t(`gameTerms.wfrpSpecs.${body.skill}.${body.spec}`) : body.spec})`
                : ''),
        target: skill.target,
    };
}

const testedCharacteristics = ({
    participant,
    character,
    rules,
}: Pick<SheetTestInput, 'participant' | 'character' | 'rules'>) =>
    withCharMods(
        foldCharacteristics(readCharacteristics(character), rules),
        [participant],
        participant?.basicInfo?.id
    );

const isPassed = ({ outcome }: PercentileTestResult) =>
    outcome === 'success' || outcome === 'critical';

export function rollWfrpSheetTest({
    participant,
    body,
    extra: rawExtra,
    character,
    rng,
    rules,
    t,
    presetRoll,
}: SheetTestInput): SheetTestResult {
    if (!acceptsWfrpSheetTest(body))
        throw new ContentError(API_ERRORS.ROLL_KIND_MISMATCH, 400);

    const extra = wfrpExtraOf(rawExtra);

    const c = testedCharacteristics({ participant, character, rules });

    const ref = refOf(body, extra.situations);

    const power = powerToSpend(participant, extra.power, ref);

    const { label, target } = sheetTarget(c, body, t);

    const left = fortuneToSpend(participant, extra.fortune);

    const edition = editionOf(rules);

    const { mode, slModifier, difficulty, unitsSl } = sheetModifiers({
        participant,
        body,
        ref,
        power,
        edge: extra.fortune === 'advantage',
        edition,
    });

    const input = fortuneInputOf(extra, left.fortune);

    const { result, fortune } = applyFortune(
        (preset) =>
            resolvePercentileTest({
                target:
                    target +
                    softenerOf(power)(
                        selfTestMod(participant, 'test', edition)
                    ),
                slModifier,
                doubles: false,
                slModel: edition.slModel,
                mode,
                rng,
                presetRoll: preset,
                forced: forcedOf(input) ?? powerForced(power),
            }),
        input,
        isPassed,
        presetRoll,
        { repeat: fateSpendsOn(rules) }
    );

    return sheetResult({
        label,
        difficulty,
        result,
        sl: unitsSl
            ? unitsSlOf(result.sl, result.roll, isPassed(result))
            : result.sl,
        situations: extra.situations,
        power,
        fortune,
        left,
    });
}
