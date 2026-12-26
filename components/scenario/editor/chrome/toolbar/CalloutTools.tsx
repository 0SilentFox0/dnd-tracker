'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import type { Editor } from '@tiptap/core';

import type { Toolbar } from './useToolbar';

import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import { CALLOUT_KINDS } from '@/lib/constants/campaign/scenario';
import type { CalloutKind } from '@/types/campaign/scenario';

export function CalloutTools({
    editor,
    toolbar: { state, off, run },
}: {
    editor: Editor | null;
    toolbar: Toolbar;
}) {
    const t = useTranslations('scenario.toolbar');

    const tCallouts = useTranslations('scenario.calloutKinds');

    const picked = useRef(false);

    const setKind = (e: Editor, kind: CalloutKind | '') => {
        if (!kind) return void e.chain().focus().lift('callout').run();

        if (e.isActive('callout'))
            return void e
                .chain()
                .focus()
                .updateAttributes('callout', { kind })
                .run();

        e.chain()
            .focus()
            .toggleWrap('callout', { kind, tag: tCallouts(kind) })
            .run();
    };

    return (
        <>
            <SelectField
                aria-label={t('callout')}
                disabled={off}
                value={state?.callout ? state.calloutKind : ''}
                onValueChange={(v) => {
                    picked.current = true;
                    run((e) => setKind(e, v as CalloutKind | ''));
                }}
                // Radix hands focus back to the trigger; after a pick typing must go on in the cell
                onCloseAutoFocus={(ev) => {
                    if (!picked.current || !editor) return;

                    picked.current = false;
                    ev.preventDefault();
                    editor.view.focus();
                }}
                allowNone
                noneLabel={t('calloutPlaceholder')}
                options={CALLOUT_KINDS.map((k) => ({
                    value: k,
                    label: tCallouts(k),
                }))}
                triggerClassName="min-h-9 w-auto rounded-sm border-[var(--rule)] bg-[var(--page)] px-2 py-1.5 text-sm text-[var(--ink)] shadow-none data-[size=default]:h-9 dark:bg-[var(--page)] dark:hover:bg-[var(--page)]"
            />
            {state?.callout && (
                <Input
                    aria-label={t('calloutTitle')}
                    value={state.calloutTag}
                    maxLength={120}
                    onChange={(ev) =>
                        run((e) =>
                            e
                                .chain()
                                .updateAttributes('callout', {
                                    tag: ev.target.value,
                                })
                                .run()
                        )
                    }
                />
            )}
        </>
    );
}
