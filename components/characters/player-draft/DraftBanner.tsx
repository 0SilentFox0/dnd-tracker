import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { HudPanel } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { useWithdrawDraft } from '@/lib/hooks/characters';

export function DraftBanner({
    campaignId,
    characterId,
    note,
    isOwner,
}: {
    campaignId: string;
    characterId: string;
    note: string | null;
    isOwner: boolean;
}) {
    const t = useTranslations('characters.draftBanner');

    const { withdraw, isPending } = useWithdrawDraft(campaignId, characterId);

    return (
        <HudPanel className="mx-3 mt-3 flex flex-col gap-2 border-hud-line sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
                <p className="hud-sc text-hud-ink">{t('pending')}</p>
                {note && (
                    <p className="mt-1 text-sm text-hud-muted">
                        {t('note', { note })}
                    </p>
                )}
            </div>
            {isOwner && (
                <div className="flex gap-2">
                    <Button asChild size="sm" variant="outline">
                        <Link href={`/campaigns/${campaignId}/character/draft`}>
                            {t('edit')}
                        </Link>
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => void withdraw()}
                    >
                        {t('withdraw')}
                    </Button>
                </div>
            )}
        </HudPanel>
    );
}
