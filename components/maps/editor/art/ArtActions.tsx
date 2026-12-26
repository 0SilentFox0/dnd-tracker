'use client';

import { useTranslations } from 'next-intl';

import { ArtSection } from './ArtSection';

import { Button } from '@/components/ui/button';
import type { useDetachMapArt, useMapArtSave } from '@/lib/hooks/battle-maps';

type ArtSave = ReturnType<typeof useMapArtSave>;

function BakeStatus({ save }: { save: ArtSave }) {
    const t = useTranslations('maps.editor.art');

    const { needsBake, lastBake } = save;

    return (
        <div className="space-y-1 text-xs" aria-live="polite">
            {needsBake && <p className="text-hud-muted">{t('bakeStale')}</p>}
            {lastBake && (
                <p className="text-hud-muted">
                    {t('bakeDone', {
                        seconds: (lastBake.ms / 1000).toFixed(1),
                        px: lastBake.cellPx,
                    })}
                </p>
            )}
        </div>
    );
}

export function ArtActions({
    save,
    detaching,
}: {
    save: ArtSave;
    detaching: ReturnType<typeof useDetachMapArt>;
}) {
    const t = useTranslations('maps.editor.art');

    return (
        <div
            data-float-bar="page"
            className="sticky bottom-0 z-10 bg-hud-panel pt-1"
            data-testid="art-actions"
        >
            <ArtSection>
                <BakeStatus save={save} />
                <div className="flex flex-wrap gap-2">
                    <span title={t('bakeHint')}>
                        <Button
                            type="button"
                            size="sm"
                            disabled={
                                !save.needsBake ||
                                save.isSaving ||
                                detaching.isPending
                            }
                            onClick={() => save.save({ bake: true })}
                        >
                            {t('bake')}
                        </Button>
                    </span>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={save.isSaving || detaching.isPending}
                        onClick={detaching.detach}
                    >
                        {t('detach')}
                    </Button>
                </div>
            </ArtSection>
        </div>
    );
}
