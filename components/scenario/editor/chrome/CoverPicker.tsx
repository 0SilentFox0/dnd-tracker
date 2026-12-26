'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Image as ImageIcon, RotateCcw } from 'lucide-react';

import { SlidePickerDialog } from '../dialogs/SlidePickerDialog';

import { HudButton } from '@/components/hud';
import { Presence } from '@/components/ui/presence';
import type { ScenarioContent } from '@/types/campaign/scenario';

export function CoverPicker({
    campaignId,
    pageId,
    cover,
    onChange,
}: {
    campaignId: string;
    pageId: string;
    cover: ScenarioContent['cover'];
    onChange: (cover: ScenarioContent['cover']) => void;
}) {
    const t = useTranslations('scenarioDesk');

    const [picking, setPicking] = useState(false);

    return (
        <div className="sd-cover">
            <HudButton type="button" onClick={() => setPicking(true)}>
                <ImageIcon className="size-4" aria-hidden />
                {t('banner.change')}
            </HudButton>
            {cover && (
                <HudButton
                    type="button"
                    aria-label={t('cover.reset')}
                    title={t('cover.reset')}
                    onClick={() => onChange(undefined)}
                >
                    <RotateCcw className="size-4" aria-hidden />
                </HudButton>
            )}
            <Presence show={picking}>
                {(open) => (
                    <SlidePickerDialog
                        campaignId={campaignId}
                        pageId={pageId}
                        title={t('cover.title')}
                        open={open}
                        onOpenChange={setPicking}
                        onPick={onChange}
                    />
                )}
            </Presence>
        </div>
    );
}
