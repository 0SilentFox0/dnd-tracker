import { withCharMods } from '../characteristics/char-stats';
import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
    SKILL_KEY_RE,
    SPEC_RE,
} from '../characteristics/constants';
import { skillTarget, value } from '../characteristics/derive';
import { foldCharacteristics } from '../characteristics/fold';
import { readCharacteristics } from '../characteristics/keys';
import { fateLeftOf, fateSpendsOn } from '../combat/fate';
import { participantStats } from '../combat/participant';
import { selfModes, selfSlMod, selfTestMod } from '../conditions/test-mod';
import { editionOf } from '../edition';
import { resolveModeSources } from '../percentile/advantage';
import {
    DIFFICULTY_KEYS,
    DIFFICULTY_SL,
    type DifficultyKey,
} from '../percentile/difficulty';
import {
    applyFortune,
    forcedOf,
    type FortuneInput,
} from '../percentile/fortune';
import { cannotSpendFortune } from '../percentile/no-fortune';
import { resolvePercentileTest } from '../percentile/resolve';
import {
    keepPositive,
    sessionPowerOffers,
    sessionUsedRecord,
    usablePower,
} from '../percentile/session-power';
import {
    difficultyStepSl,
    wfrpTestBonus,
    type WfrpTestRef,
} from '../percentile/test-bonus';
import { unitsSlOf } from '../percentile/units-sl';
import { skillDef } from '../skills/catalog';
import { wfrpState } from '../state';
import { wfrpExtraOf } from './extra';
import type { SheetPercentileRollResult, WfrpSheetExtra } from './types';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/utils/api/content-error';
import type {
    SheetTestInput,
    SheetTestResult,
} from '@/lib/utils/rules/systems/types';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import type { SheetRollBody } from '@/types/characters';

type WfrpTestBody = {
    kind: 'test';
    difficulty?: DifficultyKey;
} & ({ characteristic: CharacteristicKey } | { skill: string; spec?: string });

export function acceptsWfrpSheetTest(
    body: SheetRollBody
): body is WfrpTestBody & SheetRollBody {
    if (body.kind !== 'test') return false;

    if (
        body.difficulty !== undefined &&
        !(DIFFICULTY_KEYS as readonly string[]).includes(body.difficulty)
    )
        return false;

    if ('characteristic' in body)
        return (CHARACTERISTIC_KEYS as readonly string[]).includes(
            body.characteristic
        );

    return (
        SKILL_KEY_RE.test(body.skill) &&
        (body.spec === undefined || SPEC_RE.test(body.spec))
    );
}

function refOf(body: WfrpTestBody, situations?: string[]): WfrpTestRef {
    const declared = situations?.length ? { situations } : {};

    if ('characteristic' in body)
        return { characteristic: body.characteristic, ...declared };

    return {
        skill: body.skill,
        ...(body.spec && { spec: body.spec }),
        characteristic: skillDef(body.skill)?.characteristic ?? 'wp',
        ...declared,
    };
}

function sheetTarget(
    c: ReturnType<typeof readCharacteristics>,
    body: WfrpTestBody,
    t: SheetTestInput['t']
): { label: string; target: number } {
    if ('characteristic' in body)
        return {
            label: t(`gameTerms.characteristics.${body.characteristic}.label`),
            target: value(c, body.characteristic as CharacteristicKey),
        };

    const skill = skillTarget(c, body.skill, body.spec);

    if (!skill) throw new ContentError(API_ERRORS.ROLL_KIND_MISMATCH, 400);

    if (!skill.trained) throw new ContentError(WFRP_ERRORS.SKILL_UNTRAINED, 409);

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

function fortuneInputOf(
    extra: WfrpSheetExtra,
    fortuneLeft: number
): FortuneInput | undefined {
    const spend = extra.fortune;

    if (spend === 'advantage') return { kind: 'sl' };

    if (!spend) return undefined;

    return {
        kind: spend,
        rerolls: Math.min(extra.rerolls ?? 1, fortuneLeft),
        ...(spend === 'notFail' && extra.critical && { critical: true }),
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

    const id = participant?.basicInfo?.id;

    const c = testedCharacteristics({ participant, character, rules });

    const ref = refOf(body, extra.situations);

    const bonus = wfrpTestBonus([participant], id, ref);

    const used = extra.power ? (wfrpState(participant).sessionUsed ?? []) : [];

    const power = extra.power
        ? usablePower(sessionPowerOffers(participant), extra.power, ref, used)
        : undefined;

    if (extra.power && !power)
        throw new ContentError(
            used.includes(extra.power)
                ? WFRP_ERRORS.POWER_USED
                : WFRP_ERRORS.POWER_UNAVAILABLE,
            409
        );

    const ignoring = power?.power === 'ignoreNegatives';

    const soft = (n: number) => (ignoring ? keepPositive(n) : n);

    const difficulty = body.difficulty ?? 'challenging';

    const { label, target } = sheetTarget(c, body, t);

    const edition = editionOf(rules);

    const spend = extra.fortune;

    const fortuneLeft = spend ? (wfrpState(participant).fortune ?? 0) : 0;

    const fateLeft = spend ? fateLeftOf(participant) : 0;

    if (spend === 'notFail' ? fateLeft < 1 : spend && fortuneLeft < 1)
        throw new ContentError(
            spend === 'notFail' ? WFRP_ERRORS.NO_FATE : WFRP_ERRORS.NO_FORTUNE,
            409
        );

    if (spend && spend !== 'notFail' && cannotSpendFortune(participant))
        throw new ContentError(WFRP_ERRORS.NO_FORTUNE, 409);

    const reverse = edition.advantageModel === 'reverse';

    const edge = spend === 'advantage';

    const modeOf = resolveModeSources({
        advantage: (edge && reverse ? 1 : 0) + (bonus.modes.advantage ?? 0),
        disadvantage: ignoring
            ? 0
            : (selfModes(
                  participant,
                  'test',
                  edition,
                  'skill' in body ? body.skill : undefined
              ).disadvantage ?? 0) + (bonus.modes.disadvantage ?? 0),
    });

    const input = fortuneInputOf(extra, fortuneLeft);

    const slModifier =
        soft(DIFFICULTY_SL[difficulty]) +
        soft(selfSlMod(participant, edition)) +
        (edge && !reverse ? 1 : 0) +
        soft(modeOf.slMod) +
        soft(bonus.sl) +
        soft(difficultyStepSl(difficulty, bonus.difficultyStep)) +
        soft(
            'skill' in body && participant.abilities
                ? (participantStats(participant)?.testPenalty?.[body.skill] ??
                      0)
                : 0
        );

    const { result: r, fortune } = applyFortune(
        (preset) =>
            resolvePercentileTest({
                target: target + soft(selfTestMod(participant, 'test', edition)),
                slModifier,
                doubles: false,
                slModel: edition.slModel,
                mode: modeOf.mode,
                rng,
                presetRoll: preset,
                forced:
                    forcedOf(input) ??
                    (power?.power === 'autoPass'
                        ? { outcome: 'success' as const, minSl: 0 }
                        : undefined),
            }),
        input,
        (t) => t.outcome === 'success' || t.outcome === 'critical',
        presetRoll,
        { repeat: fateSpendsOn(rules) }
    );

    const passed = r.outcome === 'success' || r.outcome === 'critical';

    const sl = bonus.unitsSl ? unitsSlOf(r.sl, r.roll, passed) : r.sl;

    const spent: Record<string, number | Record<string, number>> = {
        ...(fortune &&
            (fortune.kind === 'notFail'
                ? { fate: fateLeft - 1 }
                : { fortune: fortuneLeft - fortune.spent })),
        ...(power && { sessionUsed: sessionUsedRecord([power.key]) }),
    };

    const resourcesAfter = Object.keys(spent).length ? spent : undefined;

    const data: SheetPercentileRollResult = {
        label,
        rawRoll: r.rawRoll,
        roll: r.roll,
        reversed: r.reversed,
        target: r.target,
        sl,
        outcome: r.outcome,
        auto: r.auto,
        difficulty,
        mode: r.mode,
        ...(sl !== r.sl && { unitsUsed: true as const }),
        ...(extra.situations?.length && { situations: extra.situations }),
        ...(power && { power: power.power }),
        ...(fortune && {
            fortune: {
                kind: fortune.kind === 'sl' ? 'advantage' : fortune.kind,
                ...(fortune.firstRoll !== undefined && {
                    firstRoll: fortune.firstRoll,
                }),
                spent: fortune.spent,
            },
        }),
    };

    return {
        kind: 'system',
        data: { ...data },
        logData: {
            label,
            rawRoll: data.rawRoll,
            roll: data.roll,
            reversed: data.reversed,
            target: data.target,
            sl: data.sl,
            outcome: data.outcome,
            auto: data.auto,
            difficulty,
            mode: data.mode,
            ...(data.situations && { situations: data.situations }),
            ...(data.unitsUsed && { unitsUsed: true }),
            ...(data.power && { power: data.power }),
        },
        ...(resourcesAfter && { resourcesAfter }),
    };
}
