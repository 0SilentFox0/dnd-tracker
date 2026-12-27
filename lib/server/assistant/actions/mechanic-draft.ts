import {
    draftMechanic,
    type MechanicDraft,
    proposeMechanicSchema,
} from './mechanic-draft-build';
import { draftView } from './mechanic-draft-view';

import 'server-only';
import { ALL_REFERENCE_KINDS } from '@/lib/cache/tags';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { withContentEffects } from '@/lib/server/assistant/actions/content/effects';
import type { AssistantWriteAction } from '@/lib/server/assistant/types';
import {
    loadRules,
    updateCampaignRules,
} from '@/lib/server/campaigns/rules/rules';
import { NEED } from '@/lib/utils/api/access/need';
import { requestDigest } from '@/lib/utils/battle/store/stable-json';
import { jsonContent } from '@/lib/utils/common/records/json';
import type { Ruleset, RulesetPatch } from '@/lib/utils/rules/schema';

export { proposeMechanicSchema };

const fingerprintOf = ({ customMechanics, scales, system }: Ruleset) =>
    requestDigest({ customMechanics, scales, system });

const patchOf = (
    rules: Ruleset,
    { mechanic, scale }: MechanicDraft
): RulesetPatch => ({
    customMechanics: { list: [...rules.customMechanics.list, mechanic] },
    ...(scale && { scales: { list: [...rules.scales.list, scale] } }),
});

export const MECHANIC_DRAFT_ACTION: AssistantWriteAction = {
    id: 'rules.propose-mechanic',
    title: 'Propose a custom mechanic',
    description:
        'Adds a custom mechanic (and, if it needs one, a scale), switched off; the DM confirms. Read rules.mechanic-guide first. Never changes or removes existing ones.',
    input: proposeMechanicSchema,
    need: NEED.write,
    effect: 'write',
    confirmation: 'campaign-settings',
    staleWhenInvalid: true,
    prepare: async (caller, raw) => {
        const { campaignId } = caller.actor;

        const rules = await loadRules(campaignId);

        const draft = await draftMechanic(
            campaignId,
            rules,
            proposeMechanicSchema.parse(raw)
        );

        const t = await getTranslator(caller.locale);

        const { view, conflicts } = draftView(t, draft, rules);

        const target = {
            domain: 'rules',
            id: campaignId,
            name: draft.mechanic.name,
        };

        return {
            summary: t('assistant.summary.mechanic', {
                name: draft.mechanic.name,
            }),
            targets: [target],
            changes: [
                {
                    target,
                    path: '$mechanic',
                    before: null,
                    after: jsonContent(view),
                },
            ],
            warnings: [t('assistant.warnings.mechanicDisabled'), ...conflicts],
            preconditions: { fingerprint: fingerprintOf(rules) },
            effects: [
                {
                    kind: 'create',
                    targets: [target],
                    description: 'rules.propose-mechanic',
                },
            ],
        };
    },
    execute: (ctx, raw) =>
        withContentEffects(ctx, ALL_REFERENCE_KINDS, async () => {
            const { campaignId } = ctx.caller.actor;

            const rules = await loadRules(campaignId);

            const draft = await draftMechanic(
                campaignId,
                rules,
                proposeMechanicSchema.parse(raw)
            );

            await updateCampaignRules(ctx.caller.actor, patchOf(rules, draft));

            return {
                data: jsonContent({
                    mechanicId: draft.mechanic.id,
                    scaleId: draft.scale?.id ?? null,
                }),
                affected: [
                    {
                        domain: 'rules',
                        id: campaignId,
                        name: draft.mechanic.name,
                    },
                ],
                warnings: [],
            };
        }),
};
