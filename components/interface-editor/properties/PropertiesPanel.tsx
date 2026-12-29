'use client';

import { type ReactNode, useState } from 'react';
import { useTranslations } from 'next-intl';
import { type LucideIcon, RotateCcw, SlidersHorizontal, X } from 'lucide-react';

import { PanelHeading } from '../shell/PanelHeading';
import { StageNotes } from '../StageNotes';
import { GeneralTab } from './GeneralTab';
import { PlacementTab } from './PlacementTab';

import { HudIconButton, HudSegmented } from '@/components/hud';
import { Button } from '@/components/ui/button';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { baseOf, type HudKey } from '@/lib/utils/common/hud-layout';

type Tab = 'general' | 'layout';

export function PropertiesPanel<Id extends string>({
    editor,
    text: { nameOf, describe },
    error,
    extra = {},
}: {
    editor: LayoutEditorOf<Id>;
    text: { nameOf(id: HudKey<Id>): string; describe(id: HudKey<Id>): string };
    /** why the last typed size was not taken */
    error?: { side: 'w' | 'h'; text: string } | null;
    /** more controls of one block, on its layout tab */
    extra?: Partial<Record<Id, ReactNode>>;
}) {
    const t = useTranslations('battleInterface.editor');

    const [tab, setTab] = useState<Tab>('general');

    const { view, selected, draft, edit, def } = editor;

    // a block the viewer does not see has nothing to edit
    const id = def.hud
        .seenBy(draft.blocks, view.viewer)
        .find((seen) => seen === selected.id);

    const Icon: LucideIcon | null = id ? def.icons[baseOf<Id>(id)] : null;

    return (
        <section
            aria-label={t('properties')}
            className="flex min-h-0 flex-1 flex-col gap-3"
        >
            <PanelHeading icon={SlidersHorizontal} title={t('properties')}>
                {id && (
                    <HudIconButton
                        title={t('close')}
                        onClick={() => selected.select(null)}
                    >
                        <X className="size-5" aria-hidden />
                    </HudIconButton>
                )}
            </PanelHeading>
            {id && Icon ? (
                <>
                    <div className="flex shrink-0 items-center gap-3 border-b border-hud-faint-deco pb-3">
                        <span className="ie-medallion">
                            <Icon className="size-8" aria-hidden />
                        </span>
                        <div className="min-w-0">
                            <h3 className="text-base font-semibold text-hud-ink">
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
                        classNames={{
                            root: 'ie-tabs shrink-0',
                            item: 'justify-center',
                        }}
                    />
                    <div className="-m-1 min-h-0 flex-1 overflow-y-auto p-1">
                        {tab === 'general' ? (
                            <GeneralTab
                                editor={editor}
                                id={id}
                                onZone={() => setTab('layout')}
                                error={error}
                            />
                        ) : (
                            <PlacementTab
                                editor={editor}
                                id={id}
                                nameOf={nameOf}
                                extra={extra[baseOf<Id>(id)]}
                            />
                        )}
                    </div>
                    <div className="shrink-0 border-t border-hud-faint-deco pt-3">
                        <Button
                            variant="outline"
                            className="w-full"
                            disabled={!draft.blocks[id]}
                            onClick={() => edit.resetBlock(id)}
                        >
                            <RotateCcw aria-hidden />
                            {t('resetBlock')}
                        </Button>
                    </div>
                </>
            ) : (
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
                    <p className="text-sm text-hud-muted">{t('noSelection')}</p>
                    <StageNotes editor={editor} nameOf={nameOf} />
                </div>
            )}
        </section>
    );
}
