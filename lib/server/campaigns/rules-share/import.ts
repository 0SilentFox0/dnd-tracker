import { z } from 'zod';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import type { Locale } from '@/lib/i18n/config';
import { formatText } from '@/lib/i18n/translate/text-ref';
import { getTranslator, type Translator } from '@/lib/i18n/translate/translator';
import { assertNotDemoCopy } from '@/lib/server/campaigns/demo-guard';
import { describeCondition, describeMechanic, describeScale } from '@/lib/server/campaigns/rule-text';
import { loadRules, updateCampaignRules } from '@/lib/server/campaigns/rules/rules';
import { idsOfRefs } from '@/lib/server/campaigns/rules-share/names';
import { ContentError } from '@/lib/server/content/errors';
import { withCampaignContentWrite } from '@/lib/server/content/write';
import type { Actor } from '@/lib/utils/api/access/actor';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';
import { fieldFingerprint } from '@/lib/utils/content/edit-patch';
import {
    storedCustomConditions,
    withCustomConditions,
} from '@/lib/utils/rules/custom-conditions';
import {
    type CustomMechanic,
    mechanicLabel,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import { type Scale, scaleLabel } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import {
    type CustomCondition,
    MAX_PACK_ENTRIES,
    type RulesPack,
    RulesPackSchema,
} from '@/lib/utils/rules/share/pack';
import {
    type EntryChoice,
    type ImportPlan,
    planImport,
} from '@/lib/utils/rules/share/plan';
import type { Slot } from '@/lib/utils/rules/share/read-slots';
import type { PackImportResult } from '@/lib/utils/rules/share/wire';

export const PackImportBodySchema = z.strictObject({
    pack: z.unknown(),
    choices: boundedRecord(
        z.enum(['take', 'skip', 'existing', 'separate']),
        MAX_PACK_ENTRIES,
        30
    ).optional(),
    basis: z.string().max(40).optional(),
});

export type PackImportBody = z.output<typeof PackImportBodySchema>;

export function parsePack(raw: unknown): RulesPack {
    const parsed = RulesPackSchema.safeParse(raw);

    if (parsed.success) return parsed.data;

    const has = (message: string) =>
        parsed.error.issues.some((i) => i.message === message);

    // only a rules file can be a newer one
    const newer =
        has(API_ERRORS.RULES_PACK_NEWER) && !has(API_ERRORS.RULES_PACK_FORMAT);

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
    // the file's own entries first, so a sentence names the one that travels with it
    const inFile = <T>(kind: Slot['kind']) =>
        slots.flatMap((s) =>
            s.kind === kind && s.value ? [s.value as T] : []
        );

    const scales = [...inFile<Scale>('scale'), ...rules.scales.list];

    const custom = [
        ...inFile<CustomCondition>('condition'),
        ...storedCustomConditions(rules),
    ];

    const withFile = withCustomConditions(
        { ...rules, scales: { ...rules.scales, list: scales } },
        custom
    );

    return Object.fromEntries(
        slots.flatMap((slot) =>
            slot.value ? [[slot.key, sentencesOf(t, slot, withFile)]] : []
        )
    );
}

async function planFor(
    campaignId: string,
    pack: RulesPack,
    choices: Record<string, EntryChoice>,
    t: Translator
) {
    const [rules, refs] = await Promise.all([
        loadRules(campaignId),
        idsOfRefs(campaignId, pack),
    ]);

    const readyName = (m: CustomMechanic) =>
        formatText(t, mechanicLabel(m)).slice(0, 60);

    const plan = planImport(pack, rules, refs, choices, readyName);

    return { rules, plan };
}

/** An unnamed ready entry is listed under its name in the reader's language */
function namedEntries(
    t: Translator,
    entries: ImportPlan['entries'],
    slots: readonly Slot[]
) {
    return entries.map((entry) => {
        const value = slots.find((s) => s.key === entry.key)?.value;

        if (entry.name || !value) return entry;

        const label =
            entry.kind === 'scale'
                ? scaleLabel(value as Scale)
                : mechanicLabel(value as CustomMechanic);

        return { ...entry, name: formatText(t, label) };
    });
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

    const t = await getTranslator(locale);

    if (basis === undefined) {
        const { rules, plan } = await planFor(
            actor.campaignId,
            pack,
            choices,
            t
        );

        const { patch: _patch, slots, entries, ...preview } = plan;

        return {
            plan: { ...preview, entries: namedEntries(t, entries, slots) },
            basis: basisOf(rules),
            texts: textsOf(t, slots, rules),
        };
    }

    // one lock around the check and the write, custom conditions included
    return withCampaignContentWrite(actor.campaignId, async () => {
        const { rules, plan } = await planFor(actor.campaignId, pack, choices, t);

        if (basisOf(rules) !== basis)
            throw new ContentError(API_ERRORS.RULES_CHANGED, 409);

        assertChoices(plan, choices);

        if (plan.patch)
            await updateCampaignRules(actor, plan.patch, 'import');

        return { added: addedBy(plan) };
    });
}
