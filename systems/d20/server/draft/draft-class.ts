import { NextResponse } from 'next/server';
import type { z } from 'zod';

import { applyClasses } from '../hero/apply-classes';
import { classDraftSchema, draftSchema } from './draft-schema';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BODY_LIMITS } from '@/lib/constants/body-limits';
import { getCachedClasses } from '@/lib/server/systems/kit';
import { parseBody } from '@/lib/utils/api/parse-body';
import { toInputJson } from '@/lib/utils/common/json';
import { classesEnabled } from '@/lib/utils/rules/classes-enabled';
import type { Ruleset } from '@/lib/utils/rules/schema';
import {
    type ClassesApplied,
    type ClassesApplyResult,
} from '@/systems/d20/rules/classes/application';
import { classesById, classModeOf } from '@/systems/d20/rules/classes/lookup';
import { toGameClassData } from '@/systems/d20/rules/classes/row';
import type { GameClassData } from '@/types/classes';

type ClassesById = Record<string, GameClassData>;

const classFields = (applied: ClassesApplied) => ({
    class: applied.class,
    subclass: applied.subclass,
    level: applied.level,
    classes: toInputJson(applied.classes),
    archetype: null,
    spellcastingAbility: applied.spellcastingAbility,
});

export type DraftClassResult =
    | {
          ok: true;
          fields: ReturnType<typeof classFields>;
          classes: ClassesApplied['classes'];
          spellSlots: ClassesApplied['spellSlots'];
      }
    | Extract<ClassesApplyResult, { ok: false }>;

/** Classes of the campaign when a draft is built from one; null = the free-text class of a flat hero */
export async function loadClassMode(
    campaignId: string,
    rules?: Ruleset
): Promise<ClassesById | null> {
    if (!classesEnabled(rules)) return null;

    const byId = classesById(
        (await getCachedClasses(campaignId)).map(toGameClassData)
    );

    return classModeOf(true, Object.keys(byId).length) ? byId : null;
}

export type ParsedDraft =
    | { data: z.infer<typeof draftSchema>; asClass: null }
    | {
          data: z.infer<typeof classDraftSchema>;
          asClass: { classId: string | undefined; classesById: ClassesById };
      };

export async function parseDraftBody(
    request: Request,
    campaign: { id: string; rules: Ruleset }
): Promise<ParsedDraft | NextResponse> {
    const byId = await loadClassMode(campaign.id, campaign.rules);

    if (!byId) {
        const data = await parseBody<z.infer<typeof draftSchema>>(
            draftSchema,
            request,
            undefined,
            { maxBytes: BODY_LIMITS.inlineImage }
        );

        return data instanceof NextResponse ? data : { data, asClass: null };
    }

    const data = await parseBody<z.infer<typeof classDraftSchema>>(
        classDraftSchema,
        request,
        undefined,
        { maxBytes: BODY_LIMITS.inlineImage }
    );

    return data instanceof NextResponse
        ? data
        : { data, asClass: { classId: data.classId, classesById: byId } };
}

export async function resolveDraftClass(input: {
    campaignId: string;
    rules: Ruleset;
    maxLevel: number;
    classId: string | undefined;
    classesById?: ClassesById;
}): Promise<DraftClassResult> {
    if (!input.classId)
        return {
            ok: false,
            status: 422,
            error: API_ERRORS.DRAFT_CLASS_REQUIRED,
        };

    const applied = await applyClasses({
        campaignId: input.campaignId,
        rules: input.rules,
        maxLevel: Math.max(input.maxLevel, 1),
        entries: [{ classId: input.classId, level: 1 }],
        spellcastingAbility: null,
        preloaded: input.classesById,
    });

    if (!applied.ok) return applied;

    if (!applied.data)
        return {
            ok: false,
            status: 422,
            error: API_ERRORS.DRAFT_CLASS_REQUIRED,
        };

    return {
        ok: true,
        fields: classFields(applied.data),
        classes: applied.data.classes,
        spellSlots: applied.data.spellSlots,
    };
}
