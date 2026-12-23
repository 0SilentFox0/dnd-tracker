import { stripPlayerHiddenStored } from '@/lib/utils/rules/player-hidden';

type CampaignRow = { inviteCode?: string | null; rules: unknown };

/** The only shape in which a whole campaign row is sent to a member. */
export function campaignForViewer<T extends CampaignRow>(
    campaign: T,
    isDM: boolean
): Omit<T, 'inviteCode'> & Partial<Pick<T, 'inviteCode'>> {
    if (isDM) return campaign;

    const { inviteCode: _inviteCode, ...visible } = campaign;

    return { ...visible, rules: stripPlayerHiddenStored(visible.rules) };
}
