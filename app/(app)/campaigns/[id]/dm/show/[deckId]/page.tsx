import { notFound } from 'next/navigation';

import { DeckEditorPageClient } from './page-client';

import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { getDeck } from '@/lib/server/show/deck-store';

export default async function DeckEditorPage({
    params,
}: {
    params: Promise<{ id: string; deckId: string }>;
}) {
    const { id, deckId } = await params;

    await requireCampaignDM(id);

    const deck = await getDeck(id, deckId);

    if (!deck) notFound();

    return <DeckEditorPageClient campaignId={id} deck={deck} />;
}
