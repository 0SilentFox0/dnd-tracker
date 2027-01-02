'use client';

import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { campaignKeys } from './keys';

import { trackEvent } from '@/lib/analytics/events';
import {
    createCampaign,
    deleteCampaign,
    joinCampaign,
    removeCampaignMember,
    rotateInviteCode,
    setCampaignMemberRole,
    updateCampaign,
} from '@/lib/api/campaigns';
import type { CampaignRoleValue } from '@/lib/constants/campaign/campaigns';
import { useCrudMutation } from '@/lib/hooks/common';

export function useCreateCampaign() {
    return useMutation({
        mutationFn: createCampaign,
        onSuccess: () => trackEvent({ event: 'campaign_create' }),
    });
}

export function useJoinCampaign() {
    return useMutation({
        mutationFn: (inviteCode: string) => joinCampaign(inviteCode),
    });
}

export function useUpdateCampaign(campaignId: string) {
    const router = useRouter();

    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (data: Parameters<typeof updateCampaign>[1]) =>
            updateCampaign(campaignId, data),
        onSuccess: () => {
            void queryClient.invalidateQueries({
                queryKey: campaignKeys.detail(campaignId),
            });
            router.refresh();
        },
    });
}

export function useRemoveCampaignMember(campaignId: string) {
    const router = useRouter();

    return useCrudMutation({
        mutationFn: (memberId: string) =>
            removeCampaignMember(campaignId, memberId),
        invalidateKeys: [
            campaignKeys.members(campaignId),
            campaignKeys.detail(campaignId),
        ],
        onSuccess: () => router.refresh(),
    });
}

export function useRotateInviteCode(campaignId: string) {
    const router = useRouter();

    return useCrudMutation({
        mutationFn: () => rotateInviteCode(campaignId),
        invalidateKeys: [campaignKeys.detail(campaignId)],
        onSuccess: () => router.refresh(),
    });
}

export function useSetCampaignMemberRole(campaignId: string) {
    const router = useRouter();

    return useCrudMutation({
        mutationFn: ({
            memberId,
            role,
        }: {
            memberId: string;
            role: CampaignRoleValue;
        }) => setCampaignMemberRole(campaignId, memberId, role),
        invalidateKeys: [campaignKeys.members(campaignId)],
        onSuccess: () => router.refresh(),
    });
}

export function useDeleteCampaign(campaignId: string) {
    const router = useRouter();

    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: () => deleteCampaign(campaignId),
        onSuccess: () => {
            queryClient.removeQueries({
                predicate: (q) => q.queryKey.includes(campaignId),
            });
            router.push('/campaigns');
            router.refresh();
        },
    });
}
