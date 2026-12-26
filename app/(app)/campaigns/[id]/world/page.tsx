import { redirect } from 'next/navigation';

import { WorldPageClient } from './page-client';

import { CampaignGameShell } from '@/app/(app)/campaigns/[id]/campaign-game-shell';
import { ErrorState } from '@/components/common/states';
import { uiLayoutKeys } from '@/lib/hooks/battle-interface';
import { worldKeys } from '@/lib/hooks/world';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { uiViewOf } from '@/lib/server/campaigns/ui-layout';
import { viewHandler } from '@/lib/server/world/map/view-handlers';
import { readOkJson } from '@/lib/utils/api/read-json';
import type { WorldView } from '@/types/campaign/world';

type ViewResult = { view: WorldView | null; failed: boolean };

async function readView(
    campaignId: string,
    mapId?: string
): Promise<ViewResult> {
    const res = await viewHandler(
        new Request(
            `http://localhost/world/view${mapId ? `?mapId=${encodeURIComponent(mapId)}` : ''}`
        ),
        campaignId
    );

    return {
        view: await readOkJson<WorldView>(res),
        failed: !res.ok && res.status !== 404,
    };
}

export default async function WorldPage({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ map?: string; marker?: string }>;
}) {
    const [{ id }, { map, marker }] = await Promise.all([params, searchParams]);

    const { campaign, isDM, userId } = await requireCampaignMember(id);

    if (isDM) {
        const query = new URLSearchParams();

        if (map) query.set('map', map);

        if (marker) query.set('marker', marker);

        redirect(`/campaigns/${id}/dm/world${query.size ? `?${query}` : ''}`);
    }

    // a map the player may not open falls back to their current one
    const first = map ? await readView(id, map) : null;

    const { view, failed } = first?.view ? first : await readView(id);

    if (failed)
        return (
            <CampaignGameShell campaign={campaign} viewer={{ isDM, userId }} active="world" hasWorld>
                <ErrorState
                    error={(await getTranslator(await getRequestLocale(), 'world'))(
                        'play.loadFailed'
                    )}
                    className="m-4"
                />
            </CampaignGameShell>
        );

    const client = (
        <WorldPageClient
            campaignId={id}
            campaignName={campaign.name}
            mapId={view?.map.id ?? null}
            markerId={
                view?.markers?.some((item) => item.id === marker)
                    ? marker
                    : undefined
            }
        />
    );

    return (
        <CampaignGameShell campaign={campaign} viewer={{ isDM, userId }} active="world" hasWorld>
            <PrefetchedQuery
                queryKey={uiLayoutKeys.view(id)}
                data={uiViewOf(campaign)}
            >
                {view ? (
                    <PrefetchedQuery queryKey={worldKeys.view(id, view.map.id)} data={view}>
                        {client}
                    </PrefetchedQuery>
                ) : client}
            </PrefetchedQuery>
        </CampaignGameShell>
    );
}
