'use client';

import { useTranslations } from 'next-intl';

import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { keyName } from '@/lib/utils/common/hud-layout';

const LOW_MAP_PERCENT = 50;

export function StageNotes<Id extends string>({
    editor,
    nameOf,
}: {
    editor: LayoutEditorOf<Id>;
    nameOf(id: Id): string;
}) {
    const t = useTranslations('battleInterface');

    const { resolved } = editor.view;

    if (!resolved) return null;

    const { folded } = resolved;

    const openShare = editor.view.openShare ?? resolved.openShare;

    return (
        <div aria-live="polite" className="space-y-1 text-sm">
            <p>{t('editor.mapVisible', { percent: openShare })}</p>
            {openShare < LOW_MAP_PERCENT && (
                <p className="text-hud-danger">{t('editor.mapLow')}</p>
            )}
            {folded.length > 0 && (
                <p className="text-hud-muted">
                    {t('editor.folded', {
                        names: folded
                            .map((key) =>
                                keyName<Id>(key, nameOf, (name) =>
                                    t('copyName', { name })
                                )
                            )
                            .join(', '),
                    })}
                </p>
            )}
        </div>
    );
}
