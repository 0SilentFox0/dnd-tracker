import { loadCampaignMembers, removeCampaignMember } from './members';
import { deleteCampaign, updateCampaignSettings } from './settings';
import { safeSettings, windowItems } from './shared';
import { loadCampaignState } from './state';
import { saveCampaignAsTemplate } from './template';

import { saveAiSettings } from '@/lib/ai/provider/settings';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CampaignKind } from '@/lib/constants/campaign/campaigns';
import { type Locale } from '@/lib/i18n/config';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { checklistProgress, checklistState } from '@/lib/onboarding/progress';
import { stepText } from '@/lib/onboarding/step-text';
import { aiSettingsSchema } from '@/lib/schemas/ai/ai';
import { createCampaignSchema } from '@/lib/schemas/campaign/campaigns';
import { cloneCampaignSchema } from '@/lib/schemas/content/templates';
import { actionResult } from '@/lib/server/assistant/json';
import type { ActionResult } from '@/lib/server/assistant/types';
import { assertCanCreateCampaign } from '@/lib/server/campaigns/lifecycle/campaign-limit';
import { createCampaignForUser } from '@/lib/server/campaigns/lifecycle/create-campaign';
import { ContentError, parseInput } from '@/lib/server/content/errors';
import { afterContentCommit } from '@/lib/server/content/write-context';
import { readOnboardingSnapshot } from '@/lib/server/onboarding/facts';
import { BUNDLE_FORMAT_VERSION } from '@/lib/server/templates/bundle';
import { listTemplates } from '@/lib/server/templates/list-templates';
import type { Actor } from '@/lib/utils/api/access/actor';

export type CampaignRun = {
    actor: Actor;
    input: Record<string, unknown>;
    locale: Locale;
    loaded: Awaited<ReturnType<typeof loadCampaignState>>;
    result: ReturnType<typeof actionResult>;
};

type CampaignHandler = (run: CampaignRun) => Promise<ActionResult>;

const createdResult = (
    { result }: CampaignRun,
    created: {
        campaign: { id: string; name: string };
        warnings: ActionResult['warnings'];
    }
): ActionResult => ({
    ...result(
        {
            id: created.campaign.id,
            name: created.campaign.name,
            href: `/campaigns/${created.campaign.id}/dm`,
        },
        created.campaign.id
    ),
    warnings: created.warnings,
});

async function createFromSource(
    run: CampaignRun,
    operation: 'create' | 'clone'
): Promise<ActionResult> {
    const { actor, input, loaded, locale } = run;

    const creation =
        operation === 'create'
            ? parseInput(createCampaignSchema, input)
            : undefined;

    const data = creation ?? parseInput(cloneCampaignSchema, input);

    await assertCanCreateCampaign(actor.userId);

    const created = await createCampaignForUser(
        actor.userId,
        {
            ...data,
            ...(creation && {
                maxLevel: creation.maxLevel,
                allowPlayerEdit: creation.allowPlayerEdit,
                critChoiceByDm: creation.critChoiceByDm,
            }),
        },
        {
            source: loaded.source ?? undefined,
            defer: afterContentCommit,
            locale,
            enforceCampaignLimit: true,
        }
    );

    if (!created.ok)
        throw new ContentError(
            API_ERRORS.ASSISTANT_TEMPLATE_UNAVAILABLE,
            created.status
        );

    return createdResult(run, created);
}

async function updateSettings(
    run: CampaignRun,
    templateOnly: boolean
): Promise<ActionResult> {
    const { actor, input, loaded, result } = run;

    if (templateOnly && loaded.state.settings.kind !== CampaignKind.TEMPLATE)
        throw new ContentError(API_ERRORS.FORBIDDEN, 403);

    return result(
        safeSettings(await updateCampaignSettings(actor, input.patch)),
        actor.campaignId
    );
}

export const CAMPAIGN_HANDLERS: Record<string, CampaignHandler> = {
    status: async ({ result, loaded, actor }) =>
        result(loaded.state.settings, actor.campaignId),
    instructions: async ({ result, loaded, actor }) =>
        result({ instructions: loaded.state.instructions }, actor.campaignId),
    members: async ({ result, actor, input }) =>
        result(
            windowItems(
                (await loadCampaignMembers(actor.campaignId)).map((row) => ({
                    id: row.id,
                    userId: row.userId,
                    role: row.role,
                    displayName: row.user.displayName,
                })),
                input
            ),
            actor.campaignId
        ),
    export: async ({ result, actor }) =>
        result(
            {
                href: `/api/campaigns/${actor.campaignId}/export`,
                formatVersion: BUNDLE_FORMAT_VERSION,
                description: 'Download the current campaign in the app',
            },
            actor.campaignId
        ),
    settings: (run) => updateSettings(run, false),
    'template.update': (run) => updateSettings(run, true),
    'instructions.set': async ({ result, actor, input }) => {
        const body = parseInput(aiSettingsSchema, input);

        return result(
            await saveAiSettings(
                actor.campaignId,
                body.instructions.trim() || null
            ),
            actor.campaignId
        );
    },
    'members.remove': async ({ result, actor, input }) =>
        result(
            await removeCampaignMember(actor, String(input.memberId)),
            actor.campaignId
        ),
    delete: async ({ result, actor }) =>
        result(await deleteCampaign(actor), actor.campaignId),
    'template.save': async (run) =>
        createdResult(
            run,
            await saveCampaignAsTemplate(
                run.actor,
                run.input,
                run.loaded.source ?? undefined
            )
        ),
    create: (run) => createFromSource(run, 'create'),
    clone: (run) => createFromSource(run, 'clone'),
};

export async function listTemplatesResult({
    result,
    actor,
    input,
}: Omit<CampaignRun, 'loaded'>) {
    const templates = await listTemplates(actor.userId);

    return result(
        windowItems(
            [
                ...templates.official.map((item) => ({
                    ...item,
                    group: 'official',
                })),
                ...templates.mine.map((item) => ({ ...item, group: 'mine' })),
            ],
            input
        ),
        actor.campaignId
    );
}

export async function onboardingResult({
    result,
    actor,
    locale,
}: Omit<CampaignRun, 'loaded' | 'input'>) {
    const { facts, checklistFlag, demoCopy } = await readOnboardingSnapshot(
        actor.campaignId,
        actor.userId,
        true
    );

    const progress = checklistProgress(facts, actor.campaignId, { demoCopy });

    const t = await getTranslator(locale, 'onboarding');

    const steps = progress.steps.map((s) => ({
        ...s,
        ...stepText(t, facts.role, s),
    }));

    return result(
        {
            role: facts.role,
            state: checklistState(
                checklistFlag ?? undefined,
                progress.allRequiredDone,
                new Date()
            ),
            steps,
            requiredDone: progress.requiredDone,
            requiredTotal: progress.requiredTotal,
        },
        actor.campaignId
    );
}
