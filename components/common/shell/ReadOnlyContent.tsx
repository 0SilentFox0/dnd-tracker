'use client';

import type { ReactNode, SyntheticEvent } from 'react';
import { useTranslations } from 'next-intl';

import { useCanEditContent } from '@/lib/hooks/common';

const EDITABLE =
    'input:not([type=search]), textarea, select, [contenteditable=true], [role=switch], [role=checkbox], [role=combobox], [role=radio], [role=slider], [type=submit]';

const block = (e: SyntheticEvent) => {
    if (!(e.target instanceof Element) || !e.target.closest(EDITABLE)) return;

    e.preventDefault();
    e.stopPropagation();
};

/** Shows a form read-only to players: editing and saving are blocked, tabs and links keep working (the API rejects writes too). */
export function ReadOnlyContent({ children }: { children: ReactNode }) {
    const canEdit = useCanEditContent();

    const t = useTranslations('common.readOnly');

    if (canEdit) return <>{children}</>;

    return (
        <div
            data-read-only
            className="min-w-0 [&_[data-slot=action-bar]]:hidden [&_:is(input,textarea,select,[role=switch],[role=checkbox],[role=combobox],[role=radio],[role=slider])]:pointer-events-none"
            onSubmitCapture={(e) => e.preventDefault()}
            onClickCapture={block}
            onPointerDownCapture={block}
            onKeyDownCapture={(e) => {
                if (e.key !== 'Tab' && !e.key.startsWith('Arrow')) block(e);
            }}
            onBeforeInputCapture={block}
            onPasteCapture={block}
            onCutCapture={block}
            onDropCapture={block}
        >
            <p
                role="status"
                className="mb-3 rounded-lg ds-inset px-3 py-2 text-sm text-hud-muted"
            >
                {t('notice')}
            </p>
            {children}
        </div>
    );
}
