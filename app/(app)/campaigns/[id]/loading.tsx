'use client';

import { usePathname } from 'next/navigation';

import CharacterEditLoading from './character/edit/loading';
import CharacterLoading from './character/loading';
import CharacterNewLoading from './character/new/loading';
import { DmRouteSkeleton } from './dm/dm-route-skeleton';
import JournalLoading from './journal/loading';
import ShowLoading from './show/loading';

import { AcquaintancesSkeleton } from '@/components/acquaintances/skeleton/AcquaintancesSkeleton';
import { CampaignDashboardSkeleton } from '@/components/campaigns/skeleton/CampaignDashboardSkeleton';
import { RoutePending } from '@/components/common/skeleton';

const ROUTES: [RegExp, () => React.ReactNode][] = [
    [/^\/character\/(new|draft)$/, CharacterNewLoading],
    [/^\/character\/edit$/, CharacterEditLoading],
    [/^\/character$/, CharacterLoading],
    [/^\/acquaintances$/, AcquaintancesSkeleton],
    [/^\/journal$/, JournalLoading],
    [/^\/show$/, ShowLoading],
];

const SCENES = /^\/(world|battles\/[^/]+)$/;

/** Entering the campaign suspends above the page boundaries, so the skeleton of the target route is picked from the URL */
export default function Loading() {
    const path = usePathname().replace(/^\/campaigns\/[^/]+/, '');

    if (SCENES.test(path)) return <RoutePending />;

    const Match = ROUTES.find(([re]) => re.test(path))?.[1];

    return (
        <>
            <div aria-hidden className="shell-header-placeholder" />
            {path.startsWith('/dm') ? (
                <DmRouteSkeleton path={path.slice(3) || '/'} />
            ) : Match ? (
                <Match />
            ) : (
                <CampaignDashboardSkeleton />
            )}
        </>
    );
}
