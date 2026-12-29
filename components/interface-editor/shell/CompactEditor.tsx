'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowLeft, Redo2, Undo2 } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import { HudChipTabs, HudPage, HudPageHeader } from '@/components/hud/page';
import { buttonVariants } from '@/components/ui/button';
import { SaveButton } from '@/components/ui/save-button';
import {
    type LayoutEditorOf,
    useShortcutLabels,
} from '@/lib/hooks/battle-interface';
import type { UiScreen } from '@/types/battle/interface';

const TABS: Record<UiScreen, string> = {
    battle: 'dm/interface',
    world: 'dm/world/interface',
};

/** A small screen: no stage, only history, saving and `children` */
export function CompactEditor<Id extends string>({
    campaignId,
    editor,
    title,
    children,
}: {
    campaignId: string;
    editor: LayoutEditorOf<Id>;
    title: string;
    children?: ReactNode;
}) {
    const t = useTranslations('battleInterface');

    const keys = useShortcutLabels();

    const { edit, save, def } = editor;

    return (
        <HudPage width="narrow">
            <Link
                href={`/campaigns/${campaignId}/dm/rules`}
                className={buttonVariants({ variant: 'ghost', size: 'sm' })}
            >
                <ArrowLeft aria-hidden />
                {t('editor.exit')}
            </Link>
            <HudPageHeader
                title={title}
                subtitle={t('editor.desktopOnly')}
                actions={
                    <>
                        <HudIconButton
                            aria-label={t('editor.undo')}
                            title={`${t('editor.undo')} (${keys.undo})`}
                            disabled={!edit.canUndo}
                            onClick={edit.undo}
                        >
                            <Undo2 className="size-4" aria-hidden />
                        </HudIconButton>
                        <HudIconButton
                            aria-label={t('editor.redo')}
                            title={`${t('editor.redo')} (${keys.redo})`}
                            disabled={!edit.canRedo}
                            onClick={edit.redo}
                        >
                            <Redo2 className="size-4" aria-hidden />
                        </HudIconButton>
                        <SaveButton
                            status={save.pending ? 'saving' : 'idle'}
                            dirty={save.dirty}
                            label={t('editor.save')}
                            onClick={() => void save.run()}
                        />
                    </>
                }
            />
            <HudChipTabs
                ariaLabel={t('tabs.label')}
                items={(Object.keys(TABS) as UiScreen[]).map((key) => ({
                    key,
                    label: t(`tabs.${key}`),
                    href: `/campaigns/${campaignId}/${TABS[key]}`,
                    active: key === def.key,
                }))}
            />
            {children}
        </HudPage>
    );
}
