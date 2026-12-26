'use client';

import { type Dispatch, useState } from 'react';
import { useTranslations } from 'next-intl';

import type { SlideMenuActions } from '../menu/slide-menu-items';
import { SlideMenu } from '../menu/SlideMenu';
import { type InspectorTab, useInspectorTabs } from './useInspectorTabs';

import { HudTabs } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { type LayerEditing, useSlideForm } from '@/lib/hooks/show';
import type { DeckDraftAction } from '@/lib/utils/show/deck-draft';
import type { Slide } from '@/types/media/show';

export interface SlideInspectorProps {
    campaignId: string;
    slide: { slide: Slide; index: number } | null;
    actions: {
        dispatch: Dispatch<DeckDraftAction>;
        close(): void;
        menu?: SlideMenuActions;
        layers?: LayerEditing;
    };
    variant: 'panel' | 'dialog';
    revision?: number;
}

function InspectorForm({
    campaignId,
    slide,
    actions,
    variant,
}: Omit<SlideInspectorProps, 'slide' | 'revision'> & { slide: Slide }) {
    const t = useTranslations('show');

    const tc = useTranslations('common');

    const live = variant === 'panel';

    const form = useSlideForm(slide, live, actions.dispatch);

    const tabs = useInspectorTabs({
        campaignId,
        slide,
        form,
        live,
        layers: actions.layers,
    });

    const [tab, setTab] = useState<InspectorTab>('content');

    const active = tabs.find((x) => x.id === tab) ?? tabs[0];

    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
                <h3 className="hud-label">{active.hint}</h3>
                {actions.menu && (
                    <SlideMenu slide={slide} actions={actions.menu} />
                )}
            </div>
            <HudTabs
                value={active.id}
                onValueChange={setTab}
                keepMounted
                styles={{ variant: 'line', trigger: 'px-1' }}
                tabs={tabs}
            />
            {!live && (
                <div className="flex gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={actions.close}
                    >
                        {tc('actions.cancel')}
                    </Button>
                    <Button
                        type="button"
                        onClick={() => {
                            form.submit();
                            actions.close();
                        }}
                        disabled={!form.valid}
                    >
                        {t('slideDialog.done')}
                    </Button>
                </div>
            )}
        </div>
    );
}

export function SlideInspector({
    slide,
    revision = 0,
    ...rest
}: SlideInspectorProps) {
    const te = useTranslations('showEditor');

    if (!slide)
        return (
            <p className="p-4 text-sm text-hud-muted">
                {te('workspace.inspectorEmpty')}
            </p>
        );

    return (
        <InspectorForm
            key={`${slide.slide.id}:${revision}`}
            slide={slide.slide}
            {...rest}
        />
    );
}
