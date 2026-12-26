'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import {
    Eye,
    FileText,
    Layers,
    Music,
    NotebookPen,
    SlidersHorizontal,
} from 'lucide-react';

import { AudiencePicker } from '../AudiencePicker';
import { LayerList } from '../inspector/LayerList';
import { SlideFieldsSection } from '../inspector/SlideFieldsSection';
import { SlideLookSection } from '../inspector/SlideLookSection';
import { SlideMusicField } from '../inspector/SlideMusicField';
import { SlideNotesField } from '../inspector/SlideNotesField';

import type { HudTab } from '@/components/hud/form';
import type { LayerEditing, useSlideForm } from '@/lib/hooks/show';
import { isImageSlide } from '@/lib/utils/show/slide-look';
import type { Slide } from '@/types/media/show';

export type InspectorTab =
    | 'content'
    | 'music'
    | 'audience'
    | 'look'
    | 'during'
    | 'layers';

const tabOf = (
    id: InspectorTab,
    label: string,
    icon: ReactNode,
    content: ReactNode
): HudTab<InspectorTab> => ({
    id,
    label: <span className="sr-only">{label}</span>,
    hint: label,
    icon,
    content: <div className="flex flex-col gap-3">{content}</div>,
});

export function useInspectorTabs({
    campaignId,
    slide,
    form: { fields, set, shown, dispatchLook },
    live,
    layers,
}: {
    campaignId: string;
    slide: Slide;
    form: ReturnType<typeof useSlideForm>;
    live: boolean;
    layers?: LayerEditing;
}): HudTab<InspectorTab>[] {
    const t = useTranslations('show');

    const te = useTranslations('showEditor');

    const tabs = [
        tabOf(
            'content',
            te('workspace.sections.content'),
            <FileText />,
            <SlideFieldsSection
                slide={slide}
                fields={fields}
                set={set}
                live={live}
            />
        ),
        tabOf(
            'music',
            te('workspace.sections.music'),
            <Music />,
            <SlideMusicField
                campaignId={campaignId}
                value={fields.trackId}
                onChange={(trackId) => set({ trackId })}
            />
        ),
        !fields.puzzle &&
            tabOf(
                'audience',
                t('audience.label'),
                <Eye />,
                <AudiencePicker
                    campaignId={campaignId}
                    value={fields.audience}
                    onChange={(audience) => set({ audience })}
                />
            ),
        isImageSlide(shown) &&
            !shown.puzzle &&
            tabOf(
                'look',
                te('look.title'),
                <SlidersHorizontal />,
                <SlideLookSection slide={shown} dispatch={dispatchLook} />
            ),
        tabOf(
            'during',
            te('during.title'),
            <NotebookPen />,
            <SlideNotesField
                slide={shown}
                notes={fields.notes}
                onNotesChange={(notes) => set({ notes })}
                onHiddenChange={(hidden) =>
                    dispatchLook({
                        type: 'update',
                        id: slide.id,
                        patch: { hidden },
                    })
                }
            />
        ),
        layers &&
            isImageSlide(slide) && {
                ...tabOf(
                    'layers',
                    te('layers.tab'),
                    <Layers />,
                    <LayerList
                        slide={shown}
                        edit={layers}
                        campaignId={campaignId}
                        phone={!live}
                    />
                ),
                badge: slide.layers?.length || undefined,
            },
    ];

    return tabs.filter((tab) => !!tab);
}
