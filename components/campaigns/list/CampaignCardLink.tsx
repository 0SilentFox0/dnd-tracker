import Link from 'next/link';

import { CampaignCardCover } from './CampaignCardCover';

import { CampaignRole } from '@/lib/constants/campaign/campaigns';
import type { Translator } from '@/lib/i18n/translate/translator';

export function CampaignCardLink({
    campaign,
    userId,
    t,
}: {
    campaign: {
        id: string;
        name: string;
        description: string | null;
        coverImage: string | null;
        inviteCode: string;
        maxLevel: number;
        members: { userId: string; role: string }[];
    };
    userId: string;
    t: Translator;
}) {
    const userMember = campaign.members.find((m) => m.userId === userId);

    const isDM = userMember?.role === CampaignRole.DM;

    return (
        <Link
            href={`/campaigns/${campaign.id}`}
            className="flex h-full flex-col"
        >
            <CampaignCardCover src={campaign.coverImage} name={campaign.name} />
            <div className="relative -mt-5 flex flex-1 flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                    <h2 className="hud-sc text-lg text-hud-ink">
                        {campaign.name}
                    </h2>
                    <span
                        className={
                            isDM
                                ? 'shrink-0 rounded-full bg-hud-accent px-2 text-sm text-hud-accent-ink'
                                : 'shrink-0 rounded-full border border-hud-line bg-hud-field px-2 text-sm text-hud-bone'
                        }
                    >
                        {t(isDM ? 'roles.dm' : 'roles.player')}
                    </span>
                </div>
                {campaign.description && (
                    <p className="text-sm text-hud-muted">
                        {campaign.description}
                    </p>
                )}
                <div className="space-y-1 text-sm text-hud-muted">
                    <p>{t('card.level', { level: campaign.maxLevel })}</p>
                    <p>
                        {t('card.players', {
                            count: campaign.members.filter(
                                (m) => m.role === CampaignRole.PLAYER
                            ).length,
                        })}
                    </p>
                    {isDM && (
                        <p>
                            {t('card.inviteCode')}{' '}
                            <code className="rounded-sm bg-hud-field px-1.5 font-mono text-hud-bone">
                                {campaign.inviteCode}
                            </code>
                        </p>
                    )}
                </div>
                <span className="mt-auto flex min-h-11 items-center justify-center rounded-sm border border-hud-accent bg-hud-field px-4 text-sm font-medium text-hud-ink">
                    {t('card.continue')}
                </span>
            </div>
        </Link>
    );
}
