'use client';

import { useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Editor } from '@tiptap/core';

import { LocationEditorToolbar } from './LocationEditorToolbar';

import { ScenarioBook } from '@/components/scenario/book/ScenarioBook';
import { RichTextEditor } from '@/components/scenario/editor/rich-text/RichTextEditor';
import { Input } from '@/components/ui/input';
import { useOptionalNotify } from '@/lib/hooks/common';
import { useAutoMentionIndex, useMentionSearch } from '@/lib/hooks/scenario';
import { useLocationImageUpload } from '@/lib/hooks/world';
import type { RichDoc } from '@/types/scenario';

export function LocationRichEditor({
    campaignId,
    doc,
    label,
    onChange,
}: {
    campaignId: string;
    doc: RichDoc;
    label?: string;
    onChange: (doc: RichDoc) => void;
}) {
    const t = useTranslations('world.location');

    const notify = useOptionalNotify();

    const search = useMentionSearch(campaignId);

    const { index } = useAutoMentionIndex(campaignId);

    const mentions = useMemo(
        () => ({ search, autoIndex: index }),
        [search, index]
    );

    const { upload, uploading } = useLocationImageUpload(campaignId);

    const [editor, setEditor] = useState<Editor | null>(null);

    const input = useRef<HTMLInputElement>(null);

    const onFile = async (file: File | undefined) => {
        if (!file || !editor) return;

        try {
            const src = await upload(file, 'inline');

            editor
                .chain()
                .focus()
                .insertContent({
                    type: 'image',
                    attrs: { src, alt: t('editor.imageAlt'), caption: null },
                })
                .run();
        } catch (e) {
            notify(e instanceof Error ? e.message : t('editor.imageFailed'));
        }
    };

    return (
        <div className="space-y-2">
            <LocationEditorToolbar
                editor={editor}
                image={{
                    busy: uploading,
                    onInsert: () => input.current?.click(),
                }}
            />
            <Input
                ref={input}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-label={t('editor.image')}
                className="sr-only"
                tabIndex={-1}
                onChange={(e) => {
                    void onFile(e.target.files?.[0]);
                    e.target.value = '';
                }}
            />
            <ScenarioBook variant="inline" theme="dark">
                <div className="text-hud-ink">
                    <RichTextEditor
                        doc={doc}
                        label={label ?? t('lore.editorLabel')}
                        mentions={mentions}
                        onChange={onChange}
                        onReady={setEditor}
                    />
                </div>
            </ScenarioBook>
        </div>
    );
}
