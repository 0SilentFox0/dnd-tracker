import type { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';

import { loadChoiceRefs } from './choice-refs';

import 'server-only';
import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { ContentError } from '@/lib/server/content/errors';
import type { HeroDb } from '@/lib/server/systems/types';
import { errorResponse } from '@/lib/utils/api/api-response';
import { planChoices } from '@/lib/utils/characters/choices/plan';
import type { ChoiceRefs } from '@/lib/utils/characters/choices/owners';
import { classesEnabled } from '@/lib/utils/characters/classes/classes-enabled';
import { toInputJson } from '@/lib/utils/common/json';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ChoicesState } from '@/types/choices';
import type { CharacterClassEntry } from '@/types/classes';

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
