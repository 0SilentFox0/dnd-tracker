import { randomUUID } from 'node:crypto';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import type { UtilityCastInput } from '@/lib/schemas/characters/out-of-combat';
import { gearRefusal } from '@/lib/server/battles/mutations/spell/cast-preflight';
import type { CharacterGate } from '@/lib/server/characters/access';
import {
    buildTargetParticipants,
    resolveCastTargets,
} from '@/lib/server/characters/core/utility-cast/targets';
import {
    type PreparedTravel,
    prepareSpellTravel,
} from '@/lib/server/characters/core/utility-cast/travel';
import { buildCharacterParticipant } from '@/lib/server/characters/participant';
import { ContentError } from '@/lib/server/content/errors';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { castMishap } from '@/lib/utils/battle/spell/cast/steps/cast-test';
import { castChoice } from '@/lib/utils/battle/spell/pay/choice';
import { ownPayOf } from '@/lib/utils/battle/spell/pay/own-pay';
import { castResourceOf } from '@/lib/utils/battle/spell/pay/resource';
import {
    layerRollDue,
    throwLayerRoll,
} from '@/lib/utils/battle/spell/pay/roll';
import {
    type CastShare,
    halvable,
    spendShare,
    testFailShare,
} from '@/lib/utils/battle/spell/pay/share';
import { toCastableSpell } from '@/lib/utils/battle/spell/to-castable';
import { outOfBattle } from '@/lib/utils/characters/resources/magic';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { assertCastRank } from '@/lib/utils/rules/systems/assert-limits';
import type { CastShortage } from '@/lib/utils/rules/systems/types';
import {
    asksDm,
    castableOutOfCombat,
    isUtilitySpell,
    sheetEffectOf,
    sheetTargetLimit,
} from '@/lib/utils/spells/model/execution';
import type { SheetEffectSpellEffect } from '@/lib/utils/spells/model/fields/utility-effects';
import type { BattleParticipant } from '@/types/battle';

export interface CastPayment {
    /** The level the spell is cast at, and the one the log names */
    level: number;
    paidLevel: number;
    /** The caster as built and as the payment left them */
    before: BattleParticipant;
    after: BattleParticipant;
    spentKey: string | undefined;
    /** The campaign's roll for the spell, when it asks for one */
    roll?: CastTestOutcome;
}

interface CastTestOutcome {
    success: boolean;
    margin: number;
    mishap?: true;
}

export interface UtilityCastPlan {
    gate: CharacterGate;
    body: UtilityCastInput;
    spell: ReturnType<typeof toCastableSpell>;
    participant: BattleParticipant;
    targets: { id: string; name: string }[];
    targetPeople: Map<string, BattleParticipant> | undefined;
    /** The system hook of the cast touches the targets themselves */
    bodyCast: boolean;
    payment: CastPayment;
    test: CastTestOutcome | undefined;
    /** Only what takes hold: a failed test leaves neither a sheet effect nor a journey */
    sheet: SheetEffectSpellEffect | undefined;
    arrival: PreparedTravel | undefined;
    /** Set when the DM has to answer the cast; the log row of the cast carries it */
    requestId: string | undefined;
    logId: string;
}

export async function planUtilityCast(
    gate: CharacterGate,
    body: UtilityCastInput
): Promise<UtilityCastPlan> {
    const { access, character } = gate;

    const { rules, maxLevel } = access.campaign;

    const { spell, utility } = await loadUtilitySpell(
        body.spellId,
        character.campaignId
    );

    const { definition } = spell;

    const sheet = utility ? sheetEffectOf(definition) : undefined;

    const hookKinds = systemServerOf(rules).utilityCastKinds;

    const bodyCast =
        !!systemServerOf(rules).utilityCast &&
        !!hookKinds &&
        definition.effects.some((e) => hookKinds.includes(e.kind));

    const targets =
        sheet || bodyCast
            ? await resolveCastTargets(
                  gate,
                  body.targetCharacterIds,
                  sheetTargetLimit(definition.targeting),
                  definition.targeting.kind === 'self'
              )
            : [];

    const travel = await prepareSpellTravel(gate, definition, body.travel);

    const { participant } = await buildCharacterParticipant(character, {
        maxLevel,
        rules,
    });

    if (!participant.spellcasting.knownSpells.includes(spell.id))
        throw new ContentError(API_ERRORS.OOC_CAST_UNKNOWN_SPELL, 422);

    const targetPeople =
        bodyCast || sheet?.restBenefit
            ? await buildTargetParticipants(targets, participant, {
                  maxLevel,
                  rules,
              })
            : undefined;

    const gear = gearRefusal(rules, participant);

    if (gear) throw new ContentError(gear, 422);

    if (body.ritual && !definition.ritual)
        throw new ContentError(API_ERRORS.OOC_CAST_NOT_RITUAL, 422);

    const payment = payForCast(participant, spell, body, rules);

    const test = payment.roll ?? rollCastTest(participant, spell, rules);

    const lands = !test || test.success;

    const requestId =
        utility && asksDm(definition) && lands ? randomUUID() : undefined;

    return {
        gate,
        body,
        spell,
        participant,
        targets,
        targetPeople,
        bodyCast,
        payment,
        test,
        sheet: lands ? sheet : undefined,
        arrival: lands ? travel : undefined,
        requestId,
        logId: requestId ?? randomUUID(),
    };
}

async function loadUtilitySpell(id: string, campaignId: string) {
    const row = await prisma.spell.findFirst({ where: { id, campaignId } });

    if (!row) throw new ContentError(API_ERRORS.OOC_CAST_UNKNOWN_SPELL, 422);

    if (!castableOutOfCombat(row))
        throw new ContentError(API_ERRORS.OOC_CAST_NOT_UTILITY, 422);

    return { spell: toCastableSpell(row), utility: isUtilitySpell(row) };
}

function payForCast(
    built: BattleParticipant,
    spell: UtilityCastPlan['spell'],
    { castLevel, ritual, slotKey: asked }: UtilityCastInput,
    rules: Ruleset
): CastPayment {
    assertCastRank(rules, { castLevel, slotKey: asked }, spell.level);

    const participant = outOfBattle(built, rules);

    const level = castLevel ?? spell.level;

    const own = ownPayOf(rules, spell);

    const layer = own ? undefined : participant.spellcasting.layer;

    const weighed = !!layer?.weight;

    if (level < spell.level)
        throw new ContentError(API_ERRORS.SLOT_TOO_LOW, 422);

    const resource =
        (level > 0 || weighed) && !ritual
            ? castResourceOf(rules, participant, spell)
            : undefined;

    if (!resource)
        return {
            roll: rollOnSheet(rules, participant, level).roll,
            level,
            paidLevel: spell.level,
            before: participant,
            after: participant,
            spentKey: undefined,
        };

    const picks = resource.picksSlot(participant);

    const reserve = !!layer && layer.pay !== 'system';

    // never health by default: it is paid only when the body names it
    const slotKey =
        asked ??
        (picks
            ? reserve
                ? `pay:${level}`
                : resource.slotKeyFor(participant, level)
            : undefined);

    const slots = own ?? ruleSystemOf(rules).magic.resource;

    if (picks && !slotKey && slots?.picksSlot(participant))
        throw new ContentError(API_ERRORS.OOC_CAST_NO_SLOT, 409);

    const choice = castChoice(rules, spell, slotKey);

    const can = resource.canCast(participant, choice);

    if (!can.ok) throw refusal(can.shortage, rules);

    const cast = layer ? (can.castLevel ?? spell.level) : level;

    const onSheet = rollOnSheet(rules, participant, cast);

    // a price by weight depends on the base's own test, so it is thrown before the payment
    const roll =
        onSheet.roll ??
        (weighed ? rollCastTest(built, spell, rules) : undefined);

    const share = onSheet.share
        ? halvable(onSheet.share, participant, slotKey, spell, rules)
        : roll && !roll.success
          ? testFailShare(participant, slotKey, spell, rules)
          : undefined;

    const after = spendShare(rules, participant, spell, choice, share);

    const slotsBefore = participant.spellcasting.spellSlots;

    const slotsAfter = after.spellcasting.spellSlots;

    return {
        roll,
        level: cast,
        paidLevel: picks ? cast : spell.level,
        before: participant,
        after,
        spentKey: Object.keys(slotsAfter).find(
            (k) =>
                (slotsAfter[k]?.current ?? 0) < (slotsBefore[k]?.current ?? 0)
        ),
    };
}

/** Out of combat the server throws the die; a failure costs its share and has no other consequence */
function rollOnSheet(
    rules: Ruleset,
    caster: BattleParticipant,
    level: number
): { roll?: CastTestOutcome; share?: CastShare } {
    if (!layerRollDue(rules, caster, level)) return {};

    const { passed } = throwLayerRoll(rules, caster, level, Math.random);

    return {
        // the margin feeds duration and system hooks of a tested base, which this roll is not
        roll: { success: passed, margin: 0 },
        ...(!passed && { share: rules.magicLayers.roll?.onFail.cost }),
    };
}

/** A shortage of a scale names nothing: the scale may be hidden from players */
function refusal(shortage: CastShortage | undefined, rules: Ruleset) {
    if (!shortage) return new ContentError(API_ERRORS.OOC_CAST_NO_SLOT, 409);

    if (shortage.unit === 'scale')
        return new ContentError(API_ERRORS.CAST_SCALE, 409);

    const { unit, need, have } = shortage;

    const name = unit === 'mana' ? rules.magicLayers.mana.name : '';

    return new ContentError(API_ERRORS.CAST_NOT_ENOUGH, 409, undefined, {
        unit: name || `abilityText.derived.castUnit.${unit}`,
        need,
        have,
    });
}

function rollCastTest(
    caster: BattleParticipant,
    spell: UtilityCastPlan['spell'],
    rules: Ruleset
): CastTestOutcome | undefined {
    const { tested } = ruleSystemOf(rules).magic;

    const magic = spell.definition.casting?.magic;

    if (!tested || !magic) return undefined;

    const cast = tested.castTest({
        caster,
        spell,
        magic,
        rules,
        rng: Math.random,
    });

    return {
        success: cast.success,
        margin: cast.margin,
        ...(castMishap(cast) !== null && { mishap: true as const }),
    };
}
