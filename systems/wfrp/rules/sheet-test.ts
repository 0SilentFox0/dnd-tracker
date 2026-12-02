import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
    SKILL_KEY_RE,
    SPEC_RE,
} from './characteristics/constants';
import { skillTarget, value } from './characteristics/derive';
import { readCharacteristics } from './characteristics/keys';
import { fateLeftOf, fateSpendsOn } from './combat/fate';
import { participantStats } from './combat/participant';
import { selfModes, selfSlMod, selfTestMod } from './conditions/test-mod';
import { resolveModeSources } from './percentile/advantage';
import {
    DIFFICULTY_KEYS,
    DIFFICULTY_SL,
    type DifficultyKey,
} from './percentile/difficulty';
import {
    applyFortune,
    forcedOf,
    type FortuneInput,
    SHEET_FORTUNE_KINDS,
    type SheetFortuneKind,
} from './percentile/fortune';
import { resolvePercentileTest } from './percentile/resolve';
import { skillDef } from './skills/catalog';
import { editionOf } from './edition';
import { wfrpState } from './state';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/utils/api/content-error';
import type {
    SheetTestInput,
    SheetTestResult,
} from '@/lib/utils/rules/systems/types';
import type { PoolValues, SheetRollBody } from '@/types/characters';

type WfrpTestBody = {
    kind: 'test';
    difficulty?: DifficultyKey;
    fortune?: SheetFortuneKind;
    rerolls?: number;
    critical?: boolean;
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

    if (
        body.fortune !== undefined &&
        !(SHEET_FORTUNE_KINDS as readonly string[]).includes(body.fortune)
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

    if (!skill.trained) throw new ContentError(API_ERRORS.SKILL_UNTRAINED, 409);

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
    body: WfrpTestBody,
    fortuneLeft: number
): FortuneInput | undefined {
    const spend = body.fortune;

    if (spend === 'advantage') return { kind: 'sl' };

    if (!spend) return undefined;

    return {
        kind: spend,
        rerolls: Math.min(body.rerolls ?? 1, fortuneLeft),
        ...(spend === 'notFail' && body.critical && { critical: true }),
    };
}

export function rollWfrpSheetTest({
    participant,
    body,
    character,
    rng,
    rules,
    t,
    presetRoll,
}: SheetTestInput): SheetTestResult {
    if (!acceptsWfrpSheetTest(body))
        throw new ContentError(API_ERRORS.ROLL_KIND_MISMATCH, 400);

    const c = readCharacteristics(character);

    const difficulty = body.difficulty ?? 'challenging';

    const { label, target } = sheetTarget(c, body, t);

    const edition = editionOf(rules);

    const spend = body.fortune;

    const fortuneLeft = spend ? (wfrpState(participant).fortune ?? 0) : 0;

    const fateLeft = spend ? fateLeftOf(participant) : 0;

    if (spend === 'notFail' ? fateLeft < 1 : spend && fortuneLeft < 1)
        throw new ContentError(
            spend === 'notFail' ? API_ERRORS.NO_FATE : API_ERRORS.NO_FORTUNE,
            409
        );

    const reverse = edition.advantageModel === 'reverse';

    const edge = spend === 'advantage';

    const modeOf = resolveModeSources({
        advantage: edge && reverse ? 1 : 0,
        disadvantage: selfModes(
            participant,
            'test',
            edition,
            'skill' in body ? body.skill : undefined
        ).disadvantage,
    });

    const input = fortuneInputOf(body, fortuneLeft);

    const slModifier =
        DIFFICULTY_SL[difficulty] +
        selfSlMod(participant, edition) +
        (edge && !reverse ? 1 : 0) +
        modeOf.slMod +
        ('skill' in body
            ? participant.abilities
                ? (participantStats(participant)?.testPenalty?.[body.skill] ??
                  0)
                : 0
            : 0);

    const { result: r, fortune } = applyFortune(
        (preset) =>
            resolvePercentileTest({
                target: target + selfTestMod(participant, 'test', edition),
                slModifier,
                doubles: false,
                slModel: edition.slModel,
                mode: modeOf.mode,
                rng,
                presetRoll: preset,
                forced: forcedOf(input),
            }),
        input,
        (t) => t.outcome === 'success' || t.outcome === 'critical',
        presetRoll,
        { repeat: fateSpendsOn(rules) }
    );

    const resourcesAfter: PoolValues | undefined = fortune
        ? fortune.kind === 'notFail'
            ? { fate: fateLeft - 1 }
            : { fortune: fortuneLeft - fortune.spent }
        : undefined;

    return {
        kind: 'percentile',
        label,
        rawRoll: r.rawRoll,
        roll: r.roll,
        reversed: r.reversed,
        target: r.target,
        sl: r.sl,
        outcome: r.outcome,
        auto: r.auto,
        difficulty,
        mode: r.mode,
        ...(fortune && {
            fortune: {
                kind: fortune.kind === 'sl' ? 'advantage' : fortune.kind,
                ...(fortune.firstRoll !== undefined && {
                    firstRoll: fortune.firstRoll,
                }),
                spent: fortune.spent,
            },
        }),
        ...(resourcesAfter && { resourcesAfter }),
    };
}
