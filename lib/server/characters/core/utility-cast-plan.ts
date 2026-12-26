import { randomUUID } from 'node:crypto';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import type { UtilityCastInput } from '@/lib/schemas/out-of-combat';
import type { CharacterGate } from '@/lib/server/characters/access';
import {
    buildTargetParticipants,
    resolveCastTargets,
} from '@/lib/server/characters/core/utility-cast-targets';
import {
    type PreparedTravel,
    prepareSpellTravel,
} from '@/lib/server/characters/core/utility-cast-travel';
import { buildCharacterParticipant } from '@/lib/server/characters/participant';
import { ContentError } from '@/lib/server/content/errors';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { proficiencyOf } from '@/lib/utils/battle/saves/access';
import { castMishap } from '@/lib/utils/battle/spell/cast/cast-test';
import { toCastableSpell } from '@/lib/utils/battle/spell/to-castable';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import {
    asksDm,
    castableOutOfCombat,
    isUtilitySpell,
    sheetEffectOf,
    sheetTargetLimit,
} from '@/lib/utils/spells/model/execution';
import type { SheetEffectSpellEffect } from '@/lib/utils/spells/model/utility-effects';
import type { BattleParticipant } from '@/types/battle';

type SpellSlots = BattleParticipant['spellcasting']['spellSlots'];

interface CastPayment {
    /** The level the spell is cast at, and the one the log names */
    level: number;
    paidLevel: number;
    before: SpellSlots;
    after: SpellSlots;
    spentKey: string | undefined;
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

    if (proficiencyOf(rules).armorBlocks?.(participant))
        throw new ContentError(
            API_ERRORS.BATTLE_CASTER_ARMOR_NOT_PROFICIENT,
            422
        );

    if (body.ritual && !definition.ritual)
        throw new ContentError(API_ERRORS.OOC_CAST_NOT_RITUAL, 422);

    const payment = payForCast(participant, spell.level, body, rules);

    const test = rollCastTest(participant, spell, rules);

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
    participant: BattleParticipant,
    spellLevel: number,
    { castLevel, ritual }: UtilityCastInput,
    rules: Ruleset
): CastPayment {
    const level = castLevel ?? spellLevel;

    if (level < spellLevel)
        throw new ContentError(API_ERRORS.SLOT_TOO_LOW, 422);

    const before = participant.spellcasting.spellSlots;

    const resource =
        level > 0 && !ritual ? ruleSystemOf(rules).magic.resource : undefined;

    if (!resource)
        return {
            level,
            paidLevel: spellLevel,
            before,
            after: before,
            spentKey: undefined,
        };

    const picks = resource.picksSlot(participant);

    const slotKey = picks ? resource.slotKeyFor(participant, level) : undefined;

    const choice = { level: spellLevel, slotKey };

    if ((picks && !slotKey) || !resource.canCast(participant, choice).ok)
        throw new ContentError(API_ERRORS.OOC_CAST_NO_SLOT, 409);

    const after = resource.spend(participant, choice).spellcasting.spellSlots;

    return {
        level,
        paidLevel: picks ? level : spellLevel,
        before,
        after,
        spentKey: Object.keys(after).find(
            (k) => (after[k]?.current ?? 0) < (before[k]?.current ?? 0)
        ),
    };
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
