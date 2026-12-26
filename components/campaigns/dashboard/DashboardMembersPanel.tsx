import { CampaignMembersList } from '@/components/campaigns/members/CampaignMembersList';
import { HudPanel } from '@/components/hud/page';
import type { Translator } from '@/lib/i18n/translate/translator';

type Members = Parameters<typeof CampaignMembersList>[0]['members'];

export function DashboardMembersPanel({
    campaignId,
    campaign,
    state,
    userId,
    narrow,
    t,
}: {
    campaignId: string;
    campaign: { members: Members; dmUserId: string; inviteCode: string | null };
    state: { isDM: boolean; isTemplate: boolean };
    userId: string;
    narrow: boolean;
    t: Translator;
}) {
    return (
        <div
            className={`relative min-h-72 min-w-0 ${narrow ? 'lg:col-span-6' : 'lg:col-span-4'}`}
        >
            <HudPanel
                className="hud-frame flex h-full flex-col lg:absolute lg:inset-0"
                data-tour="dashboard.members"
            >
                <div className="mb-2 flex items-baseline justify-between gap-2">
                    <h2 className="hud-sc text-sm tracking-[.06em] text-hud-ink">
                        {t('page.members.title')}
                    </h2>
                    <span
                        aria-label={t('page.members.count', {
                            count: campaign.members.length,
                        })}
                        className="text-xs text-hud-muted"
                    >
                        {campaign.members.length}
                    </span>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">
                    <CampaignMembersList
                        campaignId={campaignId}
                        members={campaign.members}
                        isDM={state.isDM}
                        isOwner={campaign.dmUserId === userId}
                        ownerId={campaign.dmUserId}
                        inviteCode={
                            state.isDM && !state.isTemplate
                                ? campaign.inviteCode
                                : null
                        }
                    />
                </div>
            </HudPanel>
        </div>
    );
}
