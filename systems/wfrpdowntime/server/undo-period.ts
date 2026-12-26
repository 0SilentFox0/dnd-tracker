import { randomUUID } from 'node:crypto';

import {
    type CampaignAccessResult,
    ContentError,
} from '@/lib/server/systems/kit';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { applyStashAction } from '@/lib/utils/systems-kit/items';
import {
    type Characteristics,
    keepForeign,
    readCharacteristics,
    WFRP_ERRORS,
} from '@/systems/wfrp/rules/public';
import type {
    CareerMark,
    DowntimeState,
    PeriodSnapshot,
} from '@/systems/wfrpdowntime/rules/types';
import type { Locked, Tx } from '@/systems/wfrpdowntime/server/repo';
import * as repo from '@/systems/wfrpdowntime/server/repo';
import type { Income } from '@/systems/wfrpdowntime/server/types';
import type { CharacterResources } from '@/types/characters/state';

type Campaign = CampaignAccessResult['campaign'];

export type Checked = ReturnType<typeof checkUndoable>;

const withoutHp = ({
    hp: _hp,
    ...rest
}: CharacterResources): CharacterResources => rest;

function restoredCareer(current: Characteristics, before?: CareerMark) {
    if (!before || !current.career) return {};

    const { standingLoss: _loss, ...rest } = current.career;

    return { career: { ...rest, ...before } };
}

const careerMoved = (
    hero: Parameters<typeof readCharacteristics>[0],
    snapshot: PeriodSnapshot
) => {
    const after = snapshot.after.career;

    const career = readCharacteristics(hero).career;

    return (
        !!after &&
        (career?.tier !== after.tier ||
            (!!after.careerId && career?.careerId !== after.careerId) ||
            (career?.standingLoss ?? 0) !== (after.standingLoss ?? 0))
    );
};

export function checkUndoable(locked: Locked, ids: string[], periodId: string) {
    const stale = () => new ContentError(WFRP_ERRORS.DOWNTIME_STALE, 409);

    return ids.map((id) => {
        const hero = locked.get(id);

        const d = hero && readCharacteristics(hero).downtime;

        const snapshot = d?.lastPeriod;

        if (!hero || !d || !snapshot || snapshot.id !== periodId) throw stale();

        const sameIds = jsonEqual(
            [...d.ailments.map((a) => a.id)].sort(),
            [...snapshot.after.ailmentIds].sort()
        );

        if (
            hero.resources.hp !== snapshot.after.hp ||
            !sameIds ||
            !jsonEqual(d.training, snapshot.after.training) ||
            careerMoved(hero, snapshot)
        )
            throw stale();

        return { id, hero, d, snapshot };
    });
}

export async function refundPeriodIncomes(
    tx: Tx,
    campaign: Campaign,
    checked: Checked
): Promise<Income[]> {
    const incomes: Income[] = [];

    if (!checked.some((c) => c.snapshot.coins)) return incomes;

    const coinValue = ruleSystemOf(campaign.rules).currency?.value;

    await repo.lockArtifacts(tx, campaign.id);

    for (const { id, snapshot } of checked) {
        if (!snapshot.coins) continue;

        const result = applyStashAction(
            await repo.loadStash(tx, id),
            {
                action: 'spend',
                amount: snapshot.coins.amount,
                coin: snapshot.coins.coin,
                note: '',
            },
            { newItemId: randomUUID(), coinValue }
        );

        if (!result.ok) throw new ContentError(WFRP_ERRORS.DOWNTIME_STALE, 409);

        incomes.push({ id, state: result.state, log: result.log });
    }

    return incomes;
}

export function restoredHeroes(checked: Checked) {
    return checked.map(({ id, hero, d, snapshot }) => {
        const { before } = snapshot;

        const resources =
            before.hp === undefined
                ? withoutHp(hero.resources)
                : { ...hero.resources, hp: before.hp };

        const downtime: DowntimeState = {
            ...(d.endeavour ? { endeavour: d.endeavour } : {}),
            ...(d.endeavours ? { endeavours: d.endeavours } : {}),
            ailments: before.ailments,
            ...(before.training ? { training: before.training } : {}),
        };

        const current = readCharacteristics(hero);

        return {
            id,
            resources,
            downtime,
            characteristics: keepForeign(hero.characteristics, {
                ...current,
                downtime,
                ...restoredCareer(current, before.career),
            }),
        };
    });
}

export async function planUndo(
    tx: Tx,
    campaign: Campaign,
    ids: string[],
    periodId: string
) {
    const locked = await repo.lockHeroes(tx, ids);

    const checked = checkUndoable(locked, ids, periodId);

    const incomes = await refundPeriodIncomes(tx, campaign, checked);

    return { restored: restoredHeroes(checked), incomes };
}
