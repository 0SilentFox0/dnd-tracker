'use client';

import { useTranslations } from 'next-intl';

import { SlideInspector, type SlideInspectorProps } from './workspace/SlideInspector';

import { ResponsiveDialog } from '@/components/ui/responsive-dialog';

type SlideDialogProps = Omit<SlideInspectorProps, 'variant'>;

export function SlideDialog({ campaignId, slide, actions }: SlideDialogProps) {
    const t = useTranslations('show');

    return (
        <ResponsiveDialog
            hud
            open={slide !== null}
            onOpenChange={(open) => !open && actions.close()}
            title={
                slide ? t('slide', { index: slide.index + 1 }) : t('slideBare')
            }
        >
            {slide && (
                <SlideInspector
                    campaignId={campaignId}
                    slide={slide}
                    actions={actions}
                    variant="dialog"
                />
            )}
        </ResponsiveDialog>
    );
}
