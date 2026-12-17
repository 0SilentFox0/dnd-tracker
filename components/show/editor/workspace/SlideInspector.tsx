'use client';

import { type Dispatch, type ReactNode, useState } from 'react';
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
import {
    type Fields,
    fieldsOf,
    isValid,
    patchOf,
    toPatch,
} from '../inspector/slide-fields';
import { SlideFieldsSection } from '../inspector/SlideFieldsSection';
import { SlideLookSection } from '../inspector/SlideLookSection';
import { SlideMusicField } from '../inspector/SlideMusicField';
import { SlideNotesField } from '../inspector/SlideNotesField';
import type { SlideMenuActions } from '../menu/slide-menu-items';
import { SlideMenu } from '../menu/SlideMenu';

import { type HudTab, HudTabs } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import type { LayerEditing } from '@/lib/hooks/show';
import {
    type DeckDraftAction,
    patchSlide,
    type SlidePatch,
} from '@/lib/utils/show/deck-draft';
import { isImageSlide } from '@/lib/utils/show/slide-look';
import type { Slide } from '@/types/show';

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

type InspectorTab =
    | 'content'
    | 'music'
    | 'audience'
    | 'look'
    | 'during'
    | 'layers';

const Pane = ({ children }: { children: ReactNode }) => (
    <div className="flex flex-col gap-3">{children}</div>
);

function InspectorForm({
    campaignId,
    slide,
    actions,
    variant,
}: Omit<SlideInspectorProps, 'slide' | 'revision'> & { slide: Slide }) {
    const t = useTranslations('show');

    const te = useTranslations('showEditor');

    const tc = useTranslations('common');

    const isText = slide.kind === 'text';

    const live = variant === 'panel';

    const [fields, setFields] = useState<Fields>(() => fieldsOf(slide));

    const set = (change: Partial<Fields>) => {
        const next = { ...fields, ...change };

        setFields(next);

        if (live && isValid(next, isText))
            actions.dispatch({
                type: 'update',
                id: slide.id,
                patch: patchOf(change, next, isText),
            });
    };

    const [tab, setTab] = useState<InspectorTab>('content');

    const [staged, setStaged] = useState<SlidePatch>({});

    const shown: Slide = live ? slide : patchSlide(slide, staged);

    const dispatchLook: Dispatch<DeckDraftAction> = (action) => {
        if (live || action.type !== 'update' || action.id !== slide.id)
            return actions.dispatch(action);

        setStaged((prev) => ({ ...prev, ...action.patch }));
    };

    const done = () => {
        actions.dispatch({
            type: 'update',
            id: slide.id,
            patch: { ...staged, ...toPatch(fields, isText) },
        });
        actions.close();
    };

    const tab$ = (
        id: InspectorTab,
        label: string,
        icon: ReactNode,
        content: ReactNode,
        hidden = false
    ): HudTab<InspectorTab> => ({
        id,
        label: <span className="sr-only">{label}</span>,
        hint: label,
        icon,
        content: <Pane>{content}</Pane>,
        hidden,
    });

    const image = isImageSlide(shown);

    const layerCount = slide.layers?.length ?? 0;

    const tabs = (
        [
            tab$(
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
            tab$(
                'music',
                te('workspace.sections.music'),
                <Music />,
                <SlideMusicField
                    campaignId={campaignId}
                    value={fields.trackId}
                    onChange={(trackId) => set({ trackId })}
                />
            ),
            tab$(
                'audience',
                t('audience.label'),
                <Eye />,
                <AudiencePicker
                    campaignId={campaignId}
                    value={fields.audience}
                    onChange={(audience) => set({ audience })}
                />,
                !!fields.puzzle
            ),
            tab$(
                'look',
                te('look.title'),
                <SlidersHorizontal />,
                <SlideLookSection slide={shown} dispatch={dispatchLook} />,
                !image || !!shown.puzzle
            ),
            tab$(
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
            {
                ...tab$(
                    'layers',
                    te('layers.tabLayers', { n: layerCount }),
                    <Layers />,
                    actions.layers && (
                        <LayerList
                            slide={shown}
                            edit={actions.layers}
                            campaignId={campaignId}
                            phone={!live}
                        />
                    ),
                    !actions.layers || !isImageSlide(slide)
                ),
                badge: layerCount || undefined,
            },
        ] satisfies HudTab<InspectorTab>[]
    ).filter((x) => !x.hidden);

    const active = tabs.find((x) => x.id === tab && !x.hidden) ?? tabs[0];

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
                        onClick={done}
                        disabled={!isValid(fields, isText)}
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
