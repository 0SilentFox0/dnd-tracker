'use client';

import { type ReactNode, useState } from 'react';
import { useTranslations } from 'next-intl';
import { type LucideIcon, RotateCcw, SlidersHorizontal, X } from 'lucide-react';

import { StageNotes } from '../StageNotes';
import { blocksSeenBy } from '../viewer-blocks';
import { GeneralTab } from './GeneralTab';
import { PlacementTab } from './PlacementTab';

import { HudIconButton, HudSegmented } from '@/components/hud';
import { Button } from '@/components/ui/button';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';

type Tab = 'general' | 'layout';

export function PropertiesPanel<Id extends string>({
    editor,
    text: { nameOf, describe },
    extra = {},
}: {
    editor: LayoutEditorOf<Id>;
    text: { nameOf(id: Id): string; describe(id: Id): string };
    /** more controls of one block, on its layout tab */
    extra?: Partial<Record<Id, ReactNode>>;
}) {
    const t = useTranslations('battleInterface.editor');

    const [tab, setTab] = useState<Tab>('general');

    const { view, selected, draft, edit, def } = editor;

    // a block the viewer does not see has nothing to edit
    const id = blocksSeenBy(def.hud.registry, view.viewer).find(
        (seen) => seen === selected.id
    );

    const Icon: LucideIcon | null = id ? def.icons[id] : null;

    return (
        <section
            aria-label={t('properties')}
            className="flex flex-1 flex-col gap-3"
        >
            <div className="flex items-center gap-2">
                <SlidersHorizontal
                    className="size-5 text-hud-accent-fg"
                    aria-hidden
                />
                <h2 className="hud-sc flex-1 text-lg text-hud-ink">
                    {t('properties')}
                </h2>
                {id && (
                    <HudIconButton
                        title={t('close')}
                        onClick={() => selected.select(null)}
                    >
                        <X className="size-4" aria-hidden />
                    </HudIconButton>
                )}
            </div>
            {id && Icon ? (
                <>
                    <div className="flex items-center gap-3">
                        <span className="flex size-12 shrink-0 items-center justify-center rounded-full border border-hud-accent text-hud-accent-fg">
                            <Icon className="size-6" aria-hidden />
                        </span>
                        <div className="min-w-0">
                            <h3 className="font-semibold text-hud-ink">
                                {nameOf(id)}
                            </h3>
                            <p className="text-sm text-hud-muted">
                                {describe(id)}
                            </p>
                        </div>
                    </div>
                    <HudSegmented
                        id="ie-properties-tab"
                        label={t('tabs')}
                        value={tab}
                        options={[
                            { value: 'general', label: t('general') },
                            { value: 'layout', label: t('layout') },
                        ]}
                        onValueChange={setTab}
                    />
                    {tab === 'general' ? (
                        <GeneralTab editor={editor} id={id} />
                    ) : (
                        <PlacementTab
                            editor={editor}
                            id={id}
                            nameOf={nameOf}
                            extra={extra[id]}
                        />
                    )}
                    <Button
                        variant="outline"
                        className="mt-auto shrink-0"
                        disabled={!draft.blocks[id]}
                        onClick={() => edit.resetBlock(id)}
                    >
                        <RotateCcw aria-hidden />
                        {t('resetBlock')}
                    </Button>
                </>
            ) : (
                <>
                    <p className="text-sm text-hud-muted">{t('noSelection')}</p>
                    <StageNotes editor={editor} nameOf={nameOf} />
                </>
            )}
        </section>
    );
}
