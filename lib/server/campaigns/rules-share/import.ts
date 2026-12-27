import { z } from 'zod';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import type { Locale } from '@/lib/i18n/config';
import { getTranslator, type Translator } from '@/lib/i18n/translate/translator';
import { assertNotDemoCopy } from '@/lib/server/campaigns/demo-guard';
import { describeCondition, describeMechanic, describeScale } from '@/lib/server/campaigns/rule-text';
import { loadRules, updateCampaignRules } from '@/lib/server/campaigns/rules/rules';
import { idsOfRefs } from '@/lib/server/campaigns/rules-share/names';
import { ContentError } from '@/lib/server/content/errors';
import { withCampaignContentWrite } from '@/lib/server/content/write';
import type { Actor } from '@/lib/utils/api/access/actor';
import { fieldFingerprint } from '@/lib/utils/content/edit-patch';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { Scale } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import {
    type CustomCondition,
    type RulesPack,
    RulesPackSchema,
} from '@/lib/utils/rules/share/pack';
import {
    type EntryChoice,
    type ImportPlan,
    planImport,
} from '@/lib/utils/rules/share/plan';
import { readSlots, type Slot } from '@/lib/utils/rules/share/read-slots';
import type { PackImportResult } from '@/lib/utils/rules/share/wire';

export const PackImportBodySchema = z.strictObject({
    pack: z.unknown(),
    choices: z
        .record(
            z.string().max(30),
            z.enum(['take', 'skip', 'existing', 'separate'])
        )
        .optional(),
    basis: z.string().max(40).optional(),
});

export type PackImportBody = z.output<typeof PackImportBodySchema>;

function parsePack(raw: unknown): RulesPack {
    const parsed = RulesPackSchema.safeParse(raw);

    if (parsed.success) return parsed.data;

    const newer = parsed.error.issues.some(
        (i) => i.message === API_ERRORS.RULES_PACK_NEWER
    );

    throw new ContentError(
        newer ? API_ERRORS.RULES_PACK_NEWER : API_ERRORS.RULES_PACK_FORMAT,
        400
    );
}

const basisOf = ({ customMechanics, scales, conditions, system }: Ruleset) =>
    fieldFingerprint({
        customMechanics,
        scales,
        custom: conditions.custom ?? [],
        system,
    });

function sentencesOf(t: Translator, slot: Slot, rules: Ruleset): string[] {
    const { kind, value } = slot;

    const text =
        kind === 'mechanic'
            ? describeMechanic(t, value as CustomMechanic, rules)
            : kind === 'scale'
              ? describeScale(t, value as Scale, rules)
              : describeCondition(t, value as CustomCondition, rules);

    return text.note ? [...text.lines, text.note] : text.lines;
}

function textsOf(t: Translator, slots: readonly Slot[], rules: Ruleset) {
    // the file's own scales first, so a sentence names the one that travels with it
    const inFile = slots.flatMap((s) =>
        s.kind === 'scale' && s.value ? [s.value as Scale] : []
    );

    const withScales: Ruleset = {
        ...rules,
        scales: { ...rules.scales, list: [...inFile, ...rules.scales.list] },
    };

    return Object.fromEntries(
        slots.flatMap((slot) =>
            slot.value ? [[slot.key, sentencesOf(t, slot, withScales)]] : []
        )
    );
}

async function planFor(
    campaignId: string,
    pack: RulesPack,
    choices: Record<string, EntryChoice>
) {
    const [rules, refs] = await Promise.all([
        loadRules(campaignId),
        idsOfRefs(campaignId, pack),
    ]);

    return { rules, refs, plan: planImport(pack, rules, refs, choices) };
}

/** A choice the fresh plan cannot honour stops the whole import */
function assertChoices(
    plan: ImportPlan,
    choices: Record<string, EntryChoice>
): void {
    for (const [key, choice] of Object.entries(choices)) {
        const entry = plan.entries.find((e) => e.key === key);

        if (choice !== 'skip' && !entry?.allowed.includes(choice))
            throw new ContentError(API_ERRORS.RULES_PACK_ENTRY, 422);
    }
}

function addedBy(plan: ImportPlan) {
    const count = (kind: string) =>
        plan.entries.filter(
            (e) =>
                e.kind === kind &&
                (e.choice === 'take' || e.choice === 'separate')
        ).length;

    return {
        mechanics: count('mechanic'),
        scales: count('scale'),
        conditions: count('condition'),
    };
}

export async function importRulesPack(
    actor: Actor,
    body: PackImportBody,
    locale: Locale
): Promise<PackImportResult> {
    await assertNotDemoCopy(actor.campaignId);

    const pack = parsePack(body.pack);

    const choices = body.choices ?? {};

    const { basis } = body;

    if (basis === undefined) {
        const { rules, refs, plan } = await planFor(
            actor.campaignId,
            pack,
            choices
        );

        const { patch: _patch, ...preview } = plan;

        const t = await getTranslator(locale);

        return {
            plan: preview,
            basis: basisOf(rules),
            texts: textsOf(t, readSlots(pack, rules, refs), rules),
        };
    }

    // one lock around the check and the write, custom conditions included
    return withCampaignContentWrite(actor.campaignId, async () => {
        const { rules, plan } = await planFor(actor.campaignId, pack, choices);

        if (basisOf(rules) !== basis)
            throw new ContentError(API_ERRORS.RULES_CHANGED, 409);

        assertChoices(plan, choices);

        if (plan.patch)
            await updateCampaignRules(actor, plan.patch, 'import');

        return { added: addedBy(plan) };
    });
}
