'use client';

import { type FormEvent, useRef, useState } from 'react';

import { submitFeedback, uploadFeedbackImage } from '@/lib/api/feedback';
import {
    FEEDBACK_IMAGE_TYPES,
    FEEDBACK_MAX_IMAGE_BYTES,
    FEEDBACK_MAX_IMAGES,
} from '@/lib/constants/platform/feedback';
import { useUnsavedChangesGuard } from '@/lib/hooks/common';

export type FeedbackAttachment = {
    path: string;
    label: string;
    preview: string;
};

type NoticeKey =
    | 'imageTypeError'
    | 'imageSizeError'
    | 'uploadError'
    | 'emptyError'
    | 'success'
    | 'error';

const labelOf = (index: number) => `[Image #${index + 1}]`;

/** The message without the tag of a removed image, the later tags renumbered */
function withoutTag(
    message: string,
    attachments: FeedbackAttachment[],
    index: number
) {
    let next = message
        .replace(attachments[index].label, '')
        .replace(/ {2,}/g, ' ');

    attachments.forEach((item, itemIndex) => {
        if (itemIndex > index)
            next = next.replace(item.label, labelOf(itemIndex - 1));
    });

    return next;
}

export function useFeedbackForm() {
    const [message, setMessage] = useState('');

    const [attachments, setAttachments] = useState<FeedbackAttachment[]>([]);

    const [busy, setBusy] = useState(false);

    const [uploading, setUploading] = useState(false);

    const [notice, setNotice] = useState<NoticeKey | null>(null);

    const messageRef = useRef<HTMLTextAreaElement>(null);

    const messageValue = useRef('');

    useUnsavedChangesGuard(!!message.trim() || attachments.length > 0);

    const update = (next: string) => {
        messageValue.current = next;
        setMessage(next);
    };

    const insertTag = (tag: string) => {
        const field = messageRef.current;

        const current = messageValue.current;

        const start = field?.selectionStart ?? current.length;

        const end = field?.selectionEnd ?? current.length;

        update(
            `${current.slice(0, start)}${start ? ' ' : ''}${tag}${current.slice(end)}`
        );
        requestAnimationFrame(() => {
            field?.focus();

            const caret = start + (start ? 1 : 0) + tag.length;

            field?.setSelectionRange(caret, caret);
        });
    };

    const addImage = async (file: File | null) => {
        if (!file || attachments.length >= FEEDBACK_MAX_IMAGES) return;

        setNotice(null);

        if (!Object.hasOwn(FEEDBACK_IMAGE_TYPES, file.type))
            return setNotice('imageTypeError');

        if (file.size > FEEDBACK_MAX_IMAGE_BYTES)
            return setNotice('imageSizeError');

        setUploading(true);
        try {
            const path = await uploadFeedbackImage(file);

            const label = labelOf(attachments.length);

            setAttachments((previous) => [
                ...previous,
                { path, label, preview: URL.createObjectURL(file) },
            ]);
            insertTag(label);
        } catch {
            setNotice('uploadError');
        } finally {
            setUploading(false);
        }
    };

    const removeImage = (index: number) => {
        URL.revokeObjectURL(attachments[index].preview);

        update(withoutTag(messageValue.current, attachments, index));
        setAttachments(
            attachments
                .filter((_, itemIndex) => itemIndex !== index)
                .map((item, itemIndex) => ({
                    ...item,
                    label: labelOf(itemIndex),
                }))
        );
    };

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setNotice(null);

        if (!message.trim()) return setNotice('emptyError');

        setBusy(true);
        try {
            await submitFeedback(
                message.trim(),
                attachments.map((attachment) => attachment.path)
            );
            attachments.forEach((a) => URL.revokeObjectURL(a.preview));
            setAttachments([]);
            update('');
            setNotice('success');
        } catch {
            setNotice('error');
        } finally {
            setBusy(false);
        }
    };

    return {
        message: { value: message, set: update },
        messageRef,
        images: {
            items: attachments,
            add: addImage,
            remove: removeImage,
            canAdd: attachments.length < FEEDBACK_MAX_IMAGES,
        },
        state: { busy, uploading, notice },
        submit,
    };
}
