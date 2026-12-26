'use client';

import { useTranslations } from 'next-intl';
import { Check, Crown, Link, ShieldOff, X } from 'lucide-react';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { HudPill } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { CampaignRole } from '@/lib/constants/campaign/campaigns';
import {
    useRemoveCampaignMember,
    useSetCampaignMemberRole,
} from '@/lib/hooks/campaigns';
import { useConfirm, useCopyToClipboard } from '@/lib/hooks/common';
import { inviteLinkPath } from '@/lib/utils/campaigns/invite-link';
import type { CampaignMembership, PublicUser } from '@/types/campaign/campaigns';

interface CampaignMembersListProps {
    campaignId: string;
    members: Array<CampaignMembership & { user: PublicUser }>;
    isDM: boolean;
    isOwner: boolean;
    ownerId: string;
    inviteCode?: string | null;
}

export function CampaignMembersList({
    campaignId,
    members,
    isDM,
    isOwner,
    ownerId,
    inviteCode = null,
}: CampaignMembersListProps) {
    const t = useTranslations('campaigns');

    const { copied, copy } = useCopyToClipboard();

    const confirm = useConfirm();

    const removeMember = useRemoveCampaignMember(campaignId);

    const setRole = useSetCampaignMemberRole(campaignId);

    const handlePromoteMember = (memberId: string) =>
        confirm({
            title: t('members.confirmPromote'),
            confirmLabel: t('members.promote'),
            onConfirm: () =>
                setRole.mutateAsync({ memberId, role: CampaignRole.DM }),
        });

    const handleDemoteMember = (memberId: string) =>
        confirm({
            title: t('members.confirmDemote'),
            confirmLabel: t('members.demote'),
            destructive: true,
            onConfirm: () =>
                setRole.mutateAsync({ memberId, role: CampaignRole.PLAYER }),
        });

    const handleRemoveMember = (memberId: string) =>
        confirm({
            title: t('members.confirmRemove'),
            description: inviteCode ? t('members.confirmRemoveHint') : undefined,
            confirmLabel: t('members.remove'),
            destructive: true,
            onConfirm: () => removeMember.mutateAsync(memberId),
        });

    const removingMemberId = removeMember.isPending
        ? removeMember.variables
        : null;

    const roleChangingId = setRole.isPending
        ? setRole.variables?.memberId
        : null;

    return (
        <div className="space-y-2">
            {isDM && inviteCode && (
                <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() =>
                        void copy(
                            `${window.location.origin}${inviteLinkPath(inviteCode)}`
                        )
                    }
                >
                    {copied ? (
                        <Check aria-hidden className="text-hud-accent-fg" />
                    ) : (
                        <Link aria-hidden />
                    )}
                    {copied ? t('settings.linkCopied') : t('settings.copyLink')}
                </Button>
            )}
            {members.map((member) => (
                <div
                    key={member.id}
                    className="flex min-w-0 items-center gap-2 border-b border-hud-raised py-2 last:border-b-0"
                >
                    <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full border border-hud-line bg-hud-raised text-sm font-[var(--font-hud-book)] text-hud-ink">
                        {member.user.avatar ? (
                            <OptimizedImage
                                src={member.user.avatar}
                                alt=""
                                width={72}
                                height={72}
                                className="size-full object-cover"
                                fallback={member.user.displayName
                                    .slice(0, 1)
                                    .toLocaleUpperCase()}
                            />
                        ) : (
                            member.user.displayName
                                .slice(0, 1)
                                .toLocaleUpperCase()
                        )}
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-hud-ink">
                            {member.user.displayName}
                        </p>
                        <HudPill
                            tone={
                                member.role === CampaignRole.DM
                                    ? 'role'
                                    : 'meta'
                            }
                            className="mt-1"
                        >
                            {member.role === CampaignRole.DM
                                ? t('roles.dm')
                                : t('roles.player')}
                        </HudPill>
                    </div>
                    <div className="flex shrink-0 items-center">
                        {isDM && member.role === CampaignRole.PLAYER && (
                            <>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    title={t('members.promote')}
                                    aria-label={t('members.promote')}
                                    onClick={() =>
                                        void handlePromoteMember(member.id)
                                    }
                                    disabled={roleChangingId === member.id}
                                >
                                    <Crown className="h-4 w-4" />
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    title={t('members.remove')}
                                    aria-label={t('members.remove')}
                                    onClick={() =>
                                        void handleRemoveMember(member.id)
                                    }
                                    disabled={removingMemberId === member.id}
                                >
                                    <X className="h-4 w-4" />
                                </Button>
                            </>
                        )}
                        {isOwner &&
                            member.role === CampaignRole.DM &&
                            member.userId !== ownerId && (
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    title={t('members.demote')}
                                    aria-label={t('members.demote')}
                                    onClick={() =>
                                        void handleDemoteMember(member.id)
                                    }
                                    disabled={roleChangingId === member.id}
                                >
                                    <ShieldOff className="h-4 w-4" />
                                </Button>
                            )}
                    </div>
                </div>
            ))}
        </div>
    );
}
