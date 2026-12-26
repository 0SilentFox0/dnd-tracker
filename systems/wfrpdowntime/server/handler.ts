import { randomUUID } from 'node:crypto';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterStatus } from '@/lib/constants/characters';
import {
    assertNotInActiveBattle,
    type CampaignAccessResult,
    type CharacterGate,
    ContentError,
} from '@/lib/server/systems/kit';
import { bakedStatsFor } from '@/lib/server/systems/kit/hero';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import {
    editionOf,
    foldCharacteristics,
    keepForeign,
    readCharacteristics,
    WFRP_ERRORS,
} from '@/systems/wfrp/rules/public';
import {
    loadTalentFeats,
    talentAbilitiesOf,
} from '@/systems/wfrp/server/public';
import type {
    DowntimePeriodResult,
    DowntimeSetResult,
} from '@/systems/wfrpdowntime/rules/api-types';
import { MAX_DAYS } from '@/systems/wfrpdowntime/rules/constants';
import {
    endeavourMods,
    validateEndeavour,
} from '@/systems/wfrpdowntime/rules/endeavours';
import type { DowntimeState } from '@/systems/wfrpdowntime/rules/types';
import {
    careerLookup,
    planDowntimePeriod,
} from '@/systems/wfrpdowntime/server/plan-period';
import * as repo from '@/systems/wfrpdowntime/server/repo';
import type {
    DowntimePeriodInput,
    DowntimePeriodUndoInput,
    DowntimeSetInput,
} from '@/systems/wfrpdowntime/server/schemas';
import {
    endeavourList,
    nextDowntimeState,
    tendPatientIds,
} from '@/systems/wfrpdowntime/server/set-downtime';
import type { Income } from '@/systems/wfrpdowntime/server/types';
import { planUndo } from '@/systems/wfrpdowntime/server/undo-period';
import type { Purse } from '@/types/characters/inventory';

function assertDowntimeSupported(access: CampaignAccessResult) {
    if (!ruleSystemOf(access.campaign.rules).ext?.downtime)
        throw new ContentError(WFRP_ERRORS.DOWNTIME_UNSUPPORTED, 409);
}

const purseOf = (incomes: Income[], id: string): { purse?: Purse } => {
    const income = incomes.find((i) => i.id === id);

    return income ? { purse: income.state.purse } : {};
};

export async function setDowntime(
    gate: CharacterGate,
    input: DowntimeSetInput
): Promise<DowntimeSetResult> {
    const { access, character } = gate;

    assertDowntimeSupported(access);

    const campaignId = access.campaign.id;

    if (character.status !== CharacterStatus.ACTIVE)
        throw new ContentError(API_ERRORS.REST_CHARACTERS_INVALID, 400);

    if (input.ailments && !access.isDM)
        throw new ContentError(API_ERRORS.FORBIDDEN, 403);

    const canon = editionOf(access.campaign.rules).downtimeModel === 'canon5e';

    if (input.endeavours && !canon)
        throw new ContentError(WFRP_ERRORS.DOWNTIME_UNSUPPORTED, 409);

    const list = endeavourList(input);

    const patientIds = tendPatientIds(list);

    if (
        patientIds.length &&
        (await repo.countActiveCharacters(campaignId, patientIds)) !==
            patientIds.length
    )
        throw new ContentError(API_ERRORS.REST_CHARACTERS_INVALID, 400);

    return repo.inTransaction(async (tx) => {
        const locked = (await repo.lockHeroes(tx, [character.id])).get(
            character.id
        );

        if (!locked)
            throw new ContentError(API_ERRORS.CHARACTER_NOT_FOUND, 404);

        await assertNotInActiveBattle(
            campaignId,
            [character.id],
            WFRP_ERRORS.DOWNTIME_IN_BATTLE,
            tx
        );

        const characteristics = readCharacteristics(locked);

        const earningSkill =
            canon &&
            characteristics.career &&
            list.some((e) => e.kind === 'earn')
                ? await repo.earningSkillOf(
                      tx,
                      campaignId,
                      characteristics.career
                  )
                : undefined;

        const abilities = talentAbilitiesOf(
            characteristics,
            await loadTalentFeats(tx, campaignId, [characteristics])
        );

        const tested = foldCharacteristics(
            characteristics,
            access.campaign.rules
        );

        if (
            list.some((e) =>
                validateEndeavour(
                    e,
                    tested,
                    earningSkill,
                    endeavourMods(abilities, e, tested, earningSkill)
                )
            )
        )
            throw new ContentError(WFRP_ERRORS.SKILL_UNTRAINED, 409);

        const prev: DowntimeState = characteristics.downtime ?? {
            ailments: [],
        };

        const next = nextDowntimeState(prev, input, list, canon);

        await repo.saveDowntimeState(
            tx,
            character.id,
            keepForeign(locked.characteristics, {
                ...characteristics,
                downtime: next,
            })
        );

        return { downtime: next };
    });
}

export async function passPeriod(
    access: CampaignAccessResult,
    input: DowntimePeriodInput
): Promise<DowntimePeriodResult> {
    assertDowntimeSupported(access);

    const { campaign } = access;

    if (!campaign.rules.outOfCombat.persistResources)
        throw new ContentError(API_ERRORS.OOC_RESOURCES_DISABLED, 409);

    if (input.days < 1 || input.days > MAX_DAYS)
        throw new ContentError(WFRP_ERRORS.DOWNTIME_DAYS_INVALID, 400);

    const { ids, rows } = await repo.loadActiveHeroes(
        access,
        input.characterIds
    );

    const [careers, stats] = await Promise.all([
        repo.loadCareerRows(campaign.id, rows),
        bakedStatsFor(campaign.id, rows),
    ]);

    const careerOf = careerLookup(careers);

    const periodId = randomUUID();

    return repo.inTransaction(async (tx) => {
        const { planned, incomes } = await planDowntimePeriod(tx, {
            campaign,
            rows,
            ids,
            careerOf,
            stats,
            days: input.days,
            periodId,
        });

        await repo.assertStillOutOfBattle(tx, campaign.id, ids);

        await repo.persistPeriod(
            tx,
            access,
            periodId,
            input.days,
            planned,
            incomes
        );

        return {
            periodId,
            characters: planned.map((p) => ({
                id: p.id,
                resources: p.resources,
                downtime: p.characteristics.downtime,
                ...purseOf(incomes, p.id),
            })),
        };
    });
}

export async function undoPeriod(
    access: CampaignAccessResult,
    input: DowntimePeriodUndoInput
): Promise<DowntimePeriodResult> {
    assertDowntimeSupported(access);

    const { periodId } = input;

    const { ids } = await repo.loadActiveHeroes(access, input.characterIds);

    return repo.inTransaction(async (tx) => {
        const { restored, incomes } = await planUndo(
            tx,
            access.campaign,
            ids,
            periodId
        );

        await repo.assertStillOutOfBattle(tx, access.campaign.id, ids);

        await repo.persistUndo(tx, access, periodId, restored, incomes);

        return {
            periodId,
            characters: restored.map(({ id, resources, downtime }) => ({
                id,
                resources,
                downtime,
                ...purseOf(incomes, id),
            })),
        };
    });
}
