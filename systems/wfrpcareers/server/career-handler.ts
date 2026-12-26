import {
    type CharacterGate,
    collectKeysAndStrings,
    ContentError,
} from '@/lib/server/systems/kit';
import { isRecord } from '@/lib/utils/common/records/is-record';
import {
    type Characteristics,
    editionOf,
    WFRP_ERRORS,
} from '@/systems/wfrp/rules/public';
import type { Tx } from '@/systems/wfrp/server/public';
import {
    availableXp,
    CAREER_ADVANCE_XP,
    careerChangeCost,
    planCareerAdvance,
    planCareerRevert,
    planCareerSet,
    planTrappingTick,
} from '@/systems/wfrpcareers/rules/advancement';
import { changeSheet } from '@/systems/wfrpcareers/server/change-sheet';
import { toCareerData } from '@/systems/wfrpcareers/server/content/row';
import type {
    CareerAdvanceInput,
    CareerSetInput,
    CareerTrappingInput,
} from '@/systems/wfrpcareers/server/schemas';

export type CareerResult = { characteristics: Characteristics };

const ADVANCE_ERRORS = {
    NO_CAREER: WFRP_ERRORS.CAREER_NO_CAREER,
    MAX_TIER: WFRP_ERRORS.CAREER_MAX_TIER,
    TICKS_MISSING: WFRP_ERRORS.CAREER_TICKS_MISSING,
    INSUFFICIENT_XP: WFRP_ERRORS.ADVANCE_INSUFFICIENT_XP,
} as const;

async function assertInSpeciesTable(
    tx: Tx,
    { race, campaignId }: { race: string; campaignId: string },
    careerId: string
) {
    const row = await tx.race.findFirst({
        where: { name: race, campaignId },
        select: { profile: true },
    });

    const table = isRecord(row?.profile) ? row.profile.careerTable : null;

    // the stored ids as they are: a row the schema refuses still restricts the choice
    if (
        Array.isArray(table) &&
        table.length > 0 &&
        !collectKeysAndStrings(table).has(careerId)
    )
        throw new ContentError(WFRP_ERRORS.CAREER_NOT_IN_SPECIES_TABLE, 409);
}

export async function setCareer(
    gate: CharacterGate,
    input: CareerSetInput
): Promise<CareerResult> {
    const { access, character } = gate;

    const { campaignId, race } = character;

    return changeSheet(gate, async ({ tx, locked, current, save, log }) => {
        const career = await tx.career.findFirst({
            where: { id: input.careerId, campaignId },
            select: { id: true, name: true, class: true },
        });

        if (!career) throw new ContentError(WFRP_ERRORS.CAREER_NOT_FOUND, 404);

        const canon = editionOf(access.campaign.rules).xpTables === 'canon5e';

        if (canon && !access.isDM && race)
            await assertInSpeciesTable(tx, { race, campaignId }, career.id);

        if (current.career?.careerId === career.id)
            throw new ContentError(WFRP_ERRORS.CAREER_SAME, 409);

        const previous =
            canon && input.force !== true && current.career
                ? await tx.career.findFirst({
                      where: { id: current.career.careerId, campaignId },
                      select: { class: true },
                  })
                : null;

        const cost = previous
            ? careerChangeCost(previous.class, career.class)
            : 0;

        if (cost > 0 && availableXp(locked.experience, current) < cost)
            throw new ContentError(WFRP_ERRORS.ADVANCE_INSUFFICIENT_XP, 409);

        const next = planCareerSet(current, career.id, cost);

        await save(next);
        await log('career_set', {
            careerId: career.id,
            name: career.name,
            ...(cost > 0 && { cost }),
        });

        return { characteristics: next };
    });
}

export async function advanceCareer(
    gate: CharacterGate,
    input: CareerAdvanceInput
): Promise<CareerResult> {
    const { rules } = gate.access.campaign;

    return changeSheet(gate, async ({ locked, current, save, log }) => {
        const plan = planCareerAdvance(current, rules.advancement, {
            force: input.force === true,
            ...(editionOf(rules).xpTables === 'canon5e' && {
                charge: {
                    cost: CAREER_ADVANCE_XP,
                    available: availableXp(locked.experience, current),
                },
            }),
        });

        if (!plan.ok) {
            const { career } = current;

            const issues =
                plan.error === 'TICKS_MISSING' && career
                    ? {
                          needed: rules.advancement.career.ticksRequired[
                              career.tier - 1
                          ],
                          have: career.ticks.length,
                      }
                    : undefined;

            throw new ContentError(ADVANCE_ERRORS[plan.error], 409, issues);
        }

        const charged = plan.next.spentArchived - current.spentArchived;

        await save(plan.next);
        await log('career_advance', {
            careerId: plan.next.career?.careerId,
            tier: plan.next.career?.tier,
            forced: input.force === true,
            ...(charged > 0 && { cost: charged }),
        });

        return { characteristics: plan.next };
    });
}

export async function revertCareer(gate: CharacterGate): Promise<CareerResult> {
    const { campaignId } = gate.character;

    return changeSheet(gate, async ({ tx, current, save, log }) => {
        const plan = planCareerRevert(current);

        if (!plan.ok)
            throw new ContentError(
                plan.error === 'STALE'
                    ? WFRP_ERRORS.CAREER_REVERT_STALE
                    : WFRP_ERRORS.CAREER_NOTHING_TO_REVERT,
                409
            );

        const restored = plan.next.career?.careerId;

        const career = restored
            ? await tx.career.findFirst({
                  where: { id: restored, campaignId },
                  select: { name: true },
              })
            : null;

        await save(plan.next);
        await log('career_set', {
            careerId: restored,
            ...(career && { name: career.name }),
            revert: true,
        });

        return { characteristics: plan.next };
    });
}

const TRAPPING_ERRORS = {
    NO_CAREER: WFRP_ERRORS.CAREER_NO_CAREER,
    MAX_TIER: WFRP_ERRORS.CAREER_MAX_TIER,
    NOT_LISTED: WFRP_ERRORS.CAREER_TRAPPING_NOT_LISTED,
    ALREADY: WFRP_ERRORS.CAREER_TRAPPING_TICKED,
} as const;

export async function tickTrapping(
    gate: CharacterGate,
    input: CareerTrappingInput
): Promise<CareerResult> {
    const { campaignId } = gate.character;

    return changeSheet(gate, async ({ tx, current, save }) => {
        const row = current.career
            ? await tx.career.findFirst({
                  where: { id: current.career.careerId, campaignId },
              })
            : null;

        if (current.career && !row)
            throw new ContentError(WFRP_ERRORS.CAREER_NOT_FOUND, 404);

        const plan = planTrappingTick(
            current,
            row ? toCareerData(row).tiers : [],
            input.name,
            input.ticked
        );

        if (!plan.ok) throw new ContentError(TRAPPING_ERRORS[plan.error], 409);

        await save(plan.next);

        return { characteristics: plan.next };
    });
}
