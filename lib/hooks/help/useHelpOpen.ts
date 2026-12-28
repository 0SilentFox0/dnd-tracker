'use client';

import { useCampaignNav } from './campaign-nav';

import type { HelpArticleDef } from '@/lib/onboarding/types';
import { railLeaves } from '@/lib/utils/campaigns/rail-model';

/** Where "Open" leads; `null` when the current menu has no such section */
export function useHelpOpen(article: HelpArticleDef): string | null {
    const nav = useCampaignNav();

    const { open } = article;

    if (!open) return null;

    if ('href' in open) return open.href;

    if (!nav) return null;

    const { rail } = open;

    const key =
        typeof rail === 'string' ? rail : rail[nav.isDM ? 'dm' : 'player'];

    return (
        railLeaves(nav.groups).find((leaf) => leaf.key === key)?.href ?? null
    );
}
