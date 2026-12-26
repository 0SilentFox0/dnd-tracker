'use client';

import { useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Editor } from '@tiptap/core';

import { PageTable } from './table/page-table';
import { RichPageBook } from './RichPageBook';
import { RichPageToolbar } from './RichPageToolbar';
import type { ImageUploadPort, RichPageLore } from './types';

import { RichTextEditor } from '@/components/scenario/editor/rich-text/RichTextEditor';
import { HiddenFileInput } from '@/components/ui/file-button';
import { useOptionalNotify } from '@/lib/hooks/common';
import { useAutoMentionIndex, useMentionSearch } from '@/lib/hooks/scenario';
import type { RichDoc } from '@/types/campaign/scenario';

export function RichPageEditor({
    campaignId,
    doc,
    image,
    label,
    lore = false,
    flush = false,
    onChange,
}: {
    campaignId: string;
    doc: RichDoc;
    image: ImageUploadPort;
    label?: string;
    lore?: RichPageLore;
    flush?: boolean;
    onChange: (doc: RichDoc) => void;
}) {
    const t = useTranslations('richPage.editor');

    const notify = useOptionalNotify();

    const search = useMentionSearch(campaignId);

    const { index } = useAutoMentionIndex(campaignId);

    const mentions = useMemo(
        () => ({ search, autoIndex: index }),
        [search, index]
    );

    const [editor, setEditor] = useState<Editor | null>(null);

    const input = useRef<HTMLInputElement>(null);

    const onFile = async (file: File) => {
        if (!editor) return;

        try {
            const src = await image.upload(file);

            editor
                .chain()
                .focus()
                .insertContent({
                    type: 'image',
                    attrs: { src, alt: t('imageAlt'), caption: null },
                })
                .run();
        } catch (e) {
            notify(e instanceof Error ? e.message : t('imageFailed'));
        }
    };

    return (
        <div className="space-y-2">
            <RichPageToolbar
                editor={editor}
                flush={flush}
                image={{
                    busy: image.uploading,
                    onInsert: () => input.current?.click(),
                }}
            />
            <HiddenFileInput
                ref={input}
                accept="image/jpeg,image/png,image/webp"
                inputLabel={t('image')}
                onFile={(f) => void onFile(f)}
            />
            <RichPageBook lore={lore}>
                <RichTextEditor
                    doc={doc}
                    label={label ?? t('label')}
                    tableNode={PageTable}
                    mentions={mentions}
                    onChange={onChange}
                    onReady={setEditor}
                />
            </RichPageBook>
        </div>
    );
}
