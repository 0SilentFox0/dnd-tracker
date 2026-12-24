import { randomUUID } from 'node:crypto';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterStatus } from '@/lib/constants/characters';
import {
    assertNotInActiveBattle,
    type CharacterGate,
    ContentError,
} from '@/lib/server/systems/kit';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { foldCharacteristics } from '@/systems/wfrp/rules/characteristics/fold';
import { keepForeign } from '@/systems/wfrp/rules/characteristics/foreign';
import { readCharacteristics } from '@/systems/wfrp/rules/characteristics/keys';
import type {
    DowntimePeriodResult,
    DowntimeSetResult,
} from '@/systems/wfrp/rules/downtime/api-types';
import { MAX_DAYS } from '@/systems/wfrp/rules/downtime/constants';
import {
    endeavourMods,
    validateEndeavour,
} from '@/systems/wfrp/rules/downtime/endeavours';
import type { DowntimeState } from '@/systems/wfrp/rules/downtime/types';
import { editionOf } from '@/systems/wfrp/rules/edition';
import {
    careerLookup,
    planDowntimePeriod,
} from '@/systems/wfrp/server/downtime/plan-period';
import * as repo from '@/systems/wfrp/server/downtime/repo';
import {
    endeavourList,
    nextDowntimeState,
    tendPatientIds,
} from '@/systems/wfrp/server/downtime/set-downtime';
import type { Income } from '@/systems/wfrp/server/downtime/types';
import { planUndo } from '@/systems/wfrp/server/downtime/undo-period';
import type {
    DowntimePeriodInput,
    DowntimePeriodUndoInput,
    DowntimeSetInput,
} from '@/systems/wfrp/server/downtime-schemas';
import {
    loadTalentFeats,
    talentAbilitiesOf,
} from '@/systems/wfrp/server/talents';
import type { Purse } from '@/types/inventory';

function assertDowntimeSupported(access: CampaignAccessResult) {
    if (!ruleSystemOf(access.campaign.rules).downtime)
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

    await assertNotInActiveBattle(
        campaignId,
        [character.id],
        WFRP_ERRORS.DOWNTIME_IN_BATTLE
    );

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
            await loadTalentFeats(campaignId, [characteristics])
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

    const careerOf = careerLookup(await repo.loadCareerRows(campaign.id, rows));

    const periodId = randomUUID();

    return repo.inTransaction(async (tx) => {
        const { planned, incomes } = await planDowntimePeriod(tx, {
            campaign,
            rows,
            ids,
            careerOf,
            days: input.days,
            periodId,
        });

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
