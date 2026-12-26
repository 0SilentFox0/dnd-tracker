import type { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';

import { planChoices } from '../../rules/choices/plan';
import { loadChoiceRefs } from './choice-refs';

import 'server-only';
import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { ContentError, errorResponse } from '@/lib/server/systems/kit';
import { classesEnabled } from '@/lib/server/systems/kit';
import type { HeroDb } from '@/lib/server/systems/types';
import type { Ruleset } from '@/lib/utils/battle/kit';
import { toInputJson } from '@/lib/utils/common/records/json';
import type { ChoicesState } from '@/systems/d20/types/choices';
import type { CharacterClassEntry } from '@/systems/d20/types/classes';
import type { ChoiceRefs } from '@/systems/d20/types/owners';

export type ChoiceFields = {
    raceChoices: Prisma.InputJsonValue;
    feats: Prisma.InputJsonValue;
    classes: Prisma.InputJsonValue;
    subrace?: string | null;
    backgroundId?: string | null;
    backgroundChoices?: Prisma.InputJsonValue;
    backgroundFeatPicks?: Prisma.InputJsonValue;
} & Partial<Record<AbilityKey, number>>;

export const characterClassMode = (
    rules: Ruleset,
    classes: readonly CharacterClassEntry[]
): boolean => classesEnabled(rules) && classes.length > 0;

export async function resolveCharacterChoices(input: {
    campaignId: string;
    rules: Ruleset;
    isDM: boolean;
    requireComplete?: boolean;
    character: { race: string; level: number; skills: unknown } & Record<
        AbilityKey,
        number
    >;
    before: ChoicesState;
    after: ChoicesState;
    refs?: ChoiceRefs;
    db?: HeroDb;
}): Promise<
    | { ok: true; fields: ChoiceFields; state: ChoicesState }
    | { ok: false; response: NextResponse; error: ContentError }
> {
    const classMode = characterClassMode(input.rules, input.after.classes);

    const refs =
        input.refs ??
        (await loadChoiceRefs(input.campaignId, input.character.race, {
            classMode,
            backgroundIds: [
                input.before.backgroundId,
                input.after.backgroundId,
            ],
            picked: input.requireComplete
                ? undefined
                : [input.before, input.after],
            db: input.db,
        }));

    const scores = Object.fromEntries(
        ABILITY_KEYS.map((k) => [k, input.character[k]])
    ) as Record<AbilityKey, number>;

    const plan = planChoices({
        before: input.before,
        after: input.after,
        refs,
        classMode,
        isDM: input.isDM,
        level: input.character.level,
        scores,
        skills: input.character.skills,
        requireComplete: input.requireComplete,
    });

    if (!plan.ok)
        return {
            ok: false,
            response: errorResponse(
                plan.message,
                plan.status,
                plan.issues,
                plan.params
            ),
            error: new ContentError(
                plan.message,
                plan.status,
                plan.issues,
                plan.params
            ),
        };

    return {
        ok: true,
        state: plan.state,
        fields: {
            ...(plan.state.backgroundId !== undefined && {
                backgroundId: plan.state.backgroundId,
                backgroundChoices: toInputJson(
                    plan.state.backgroundChoices ?? {}
                ),
                backgroundFeatPicks: toInputJson(
                    plan.state.backgroundFeatPicks ?? {}
                ),
            }),
            raceChoices: toInputJson(plan.state.raceChoices),
            feats: toInputJson(plan.state.feats),
            classes: toInputJson(plan.state.classes),
            ...(plan.subrace !== undefined && { subrace: plan.subrace }),
            ...plan.scores,
        },
    };
}
