'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { CompassRose } from './CompassRose';
import { SaveState } from './SaveState';
import { TopActions } from './TopActions';

import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';

export function EditorTopBar<Id extends string>({
    campaignId,
    title,
    editor,
    onPreview,
}: {
    campaignId: string;
    title: string;
    editor: LayoutEditorOf<Id>;
    onPreview(): void;
}) {
    const t = useTranslations('battleInterface');

    const { save } = editor;

    return (
        <header className="ie-top">
            <Link
                href={`/campaigns/${campaignId}/dm/rules`}
                aria-label={t('editor.back')}
                title={t('editor.back')}
                className="ie-logo ds-interactive rounded-full text-hud-accent-fg"
            >
                <CompassRose className="ie-compass size-14" />
            </Link>
            <div className="ie-title flex min-w-0 items-center gap-3">
                <h1 className="truncate text-2xl font-semibold text-hud-ink">
                    {title}
                </h1>
                <span className="h-6 w-px bg-hud-faint-deco" aria-hidden />
                <SaveState dirty={save.dirty} at={save.savedAt} />
            </div>
            <TopActions editor={editor} onPreview={onPreview} />
        </header>
    );
}
