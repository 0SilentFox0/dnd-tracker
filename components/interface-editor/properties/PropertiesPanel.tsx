'use client';

import { type ReactNode, useState } from 'react';
import { useTranslations } from 'next-intl';
import { type LucideIcon, RotateCcw, SlidersHorizontal, X } from 'lucide-react';

import { PanelHeading } from '../shell/PanelHeading';
import { StageNotes } from '../StageNotes';
import { AudienceTab } from './AudienceTab';
import { GeneralTab } from './GeneralTab';
import { StyleTab } from './StyleTab';

import { HudIconButton, HudSegmented } from '@/components/hud';
import { Button } from '@/components/ui/button';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import {
    baseOf,
    copyOf,
    type HudKey,
    isCopy,
} from '@/lib/utils/common/hud-layout';

type Tab = 'general' | 'style' | 'extra';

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
    /** more controls of one block, on a third tab */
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

    const more = id ? extra[baseOf<Id>(id)] : null;

    // a required original is for everyone, so only its copy has the choice
    const paired =
        !!id &&
        (isCopy(id) ||
            (!!draft.blocks[copyOf(baseOf<Id>(id))] &&
                !def.hud.registry.blocks[baseOf<Id>(id)].required));

    const third = more ? t('actionsTab') : paired && t('audienceTab');

    const shown: Tab = tab === 'extra' && !third ? 'general' : tab;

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
                        value={shown}
                        options={[
                            { value: 'general' as Tab, label: t('general') },
                            { value: 'style' as Tab, label: t('style') },
                            ...(third
                                ? [{ value: 'extra' as Tab, label: third }]
                                : []),
                        ]}
                        onValueChange={setTab}
                        classNames={{
                            root: 'ie-tabs shrink-0',
                            item: 'justify-center',
                        }}
                    />
                    <div className="ie-fade -m-1 min-h-0 flex-1 overflow-y-auto p-1">
                        {shown === 'general' && (
                            <GeneralTab
                                editor={editor}
                                id={id}
                                nameOf={nameOf}
                                error={error}
                            />
                        )}
                        {shown === 'style' && (
                            <StyleTab editor={editor} id={id} />
                        )}
                        {shown === 'extra' &&
                            (more ?? <AudienceTab editor={editor} id={id} />)}
                    </div>
                    <div className="shrink-0 border-t border-hud-faint-deco pt-3">
                        <Button
                            variant="outline"
                            className="w-full"
                            disabled={
                                !draft.blocks[id] || draft.blocks[id]?.lock
                            }
                            onClick={() => edit.resetBlock(id)}
                        >
                            <RotateCcw aria-hidden />
                            {t('resetBlock')}
                        </Button>
                        {draft.blocks[id]?.lock && (
                            <p className="pt-1 text-sm text-hud-muted">
                                {t('lockedNote')}
                            </p>
                        )}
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
