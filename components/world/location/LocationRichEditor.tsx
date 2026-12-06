'use client';

import { useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Editor } from '@tiptap/core';

import { LocationTable } from './table/location-table';
import { LocationBook } from './LocationBook';
import { LocationEditorToolbar } from './LocationEditorToolbar';

import { RichTextEditor } from '@/components/scenario/editor/rich-text/RichTextEditor';
import { HiddenFileInput } from '@/components/ui/file-button';
import { useOptionalNotify } from '@/lib/hooks/common';
import { useAutoMentionIndex, useMentionSearch } from '@/lib/hooks/scenario';
import { useLocationImageUpload } from '@/lib/hooks/world';
import type { RichDoc } from '@/types/scenario';

export function LocationRichEditor({
    campaignId,
    doc,
    label,
    lore = false,
    onChange,
}: {
    campaignId: string;
    doc: RichDoc;
    label?: string;
    lore?: boolean;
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

    const onFile = async (file: File) => {
        if (!editor) return;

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
            <HiddenFileInput
                ref={input}
                accept="image/jpeg,image/png,image/webp"
                inputLabel={t('editor.image')}
                onFile={(f) => void onFile(f)}
            />
            <LocationBook lore={lore}>
                <RichTextEditor
                    doc={doc}
                    label={label ?? t('lore.editorLabel')}
                    tableNode={LocationTable}
                    mentions={mentions}
                    onChange={onChange}
                    onReady={setEditor}
                />
            </LocationBook>
        </div>
    );
}
