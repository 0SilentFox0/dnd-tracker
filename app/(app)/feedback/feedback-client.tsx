'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { ImagePlus, X } from 'lucide-react';

import { HudFormPage, HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { FileButton } from '@/components/ui/file-button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FEEDBACK_MAX_IMAGE_BYTES, FEEDBACK_MAX_IMAGES } from '@/lib/server/feedback/constants';
import { createClient } from '@/lib/supabase/client';

type Attachment = { path: string; label: string; preview: string };

export function FeedbackClient() {
    const t = useTranslations('feedback');

    const [message, setMessage] = useState('');

    const [attachments, setAttachments] = useState<Attachment[]>([]);

    const [busy, setBusy] = useState(false);

    const [uploading, setUploading] = useState(false);

    const [notice, setNotice] = useState('');

    const messageRef = useRef<HTMLTextAreaElement>(null);

    const messageValue = useRef('');

    const insertTag = (tag: string) => {
        const field = messageRef.current;

        const current = messageValue.current;

        const start = field?.selectionStart ?? current.length;

        const end = field?.selectionEnd ?? current.length;

        const next = `${current.slice(0, start)}${start ? ' ' : ''}${tag}${current.slice(end)}`;

        messageValue.current = next;
        setMessage(next);
        requestAnimationFrame(() => {
            field?.focus();

            const caret = start + (start ? 1 : 0) + tag.length;

            field?.setSelectionRange(caret, caret);
        });
    };

    const uploadFiles = async (files: File[] | null) => {
        if (!files) return;

        setNotice('');
        setUploading(true);

        const client = createClient();

        let nextIndex = attachments.length;

        try {
            for (const file of Array.from(files)) {
                if (nextIndex >= FEEDBACK_MAX_IMAGES) break;

                if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
                    setNotice(t('imageTypeError'));
                    continue;
                }

                if (file.size > FEEDBACK_MAX_IMAGE_BYTES) {
                    setNotice(t('imageSizeError'));
                    continue;
                }

                try {
                    const ticketResponse = await fetch('/api/feedback/upload', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ contentType: file.type }),
                    });

                    if (!ticketResponse.ok) throw new Error('upload ticket failed');

                    const ticket = (await ticketResponse.json()) as {
                        bucket: string;
                        path: string;
                        token: string;
                    };

                    const { error } = await client.storage
                        .from(ticket.bucket)
                        .uploadToSignedUrl(ticket.path, ticket.token, file, {
                            contentType: file.type,
                        });

                    if (error) throw error;

                    const label = `[Image #${nextIndex + 1}]`;

                    nextIndex += 1;
                    setAttachments((previous) => [
                        ...previous,
                        { path: ticket.path, label, preview: URL.createObjectURL(file) },
                    ]);
                    insertTag(label);
                } catch {
                    setNotice(t('uploadError'));
                }
            }
        } finally {
            setUploading(false);
        }
    };

    const removeAttachment = (index: number) => {
        const removed = attachments[index];

        URL.revokeObjectURL(removed.preview);

        const remaining = attachments.filter((_, itemIndex) => itemIndex !== index)
            .map((item, itemIndex) => ({ ...item, label: `[Image #${itemIndex + 1}]` }));

        let nextMessage = messageValue.current
            .replace(removed.label, '')
            .replace(/ {2,}/g, ' ');

        attachments.forEach((item, itemIndex) => {
            if (itemIndex > index)
                nextMessage = nextMessage.replace(item.label, `[Image #${itemIndex}]`);
        });
        setMessage(nextMessage);
        messageValue.current = nextMessage;
        setAttachments(remaining);
    };

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setNotice('');

        if (!message.trim()) {
            setNotice(t('emptyError'));

            return;
        }

        setBusy(true);
        try {
            const response = await fetch('/api/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: message.trim(),
                    attachments: attachments.map((attachment) => attachment.path),
                }),
            });

            if (!response.ok) throw new Error('submit failed');

            attachments.forEach((attachment) => URL.revokeObjectURL(attachment.preview));
            setAttachments([]);
            setMessage('');
            messageValue.current = '';
            setNotice(t('success'));
        } catch {
            setNotice(t('error'));
        } finally {
            setBusy(false);
        }
    };

    return (
        <HudFormPage header={{ title: t('title'), aside: t('subtitle') }}>
            <form onSubmit={submit} className="space-y-4">
                <HudSection title={t('message')}>
                    <Label htmlFor="feedback-message">{t('message')}</Label>
                    <Textarea
                        ref={messageRef}
                        id="feedback-message"
                        value={message}
                        onChange={(event) => {
                            messageValue.current = event.target.value;
                            setMessage(event.target.value);
                        }}
                        placeholder={t('messagePlaceholder')}
                        maxLength={5000}
                        rows={8}
                        required
                    />
                    <p className="text-right text-xs text-hud-muted">
                        {message.length}/5000
                    </p>
                </HudSection>
                <HudSection title={t('images')}>
                    <div className="flex flex-wrap items-center gap-3">
                        <FileButton
                            accept="image/png,image/jpeg,image/webp"
                            inputLabel={t('addImages')}
                            disabled={busy || uploading || attachments.length >= FEEDBACK_MAX_IMAGES}
                            variant="outline"
                            size="sm"
                            onFile={(file) => void uploadFiles([file])}
                        >
                            <ImagePlus aria-hidden className="size-4" />
                            {t('addImages')}
                        </FileButton>
                        <p className="text-xs text-hud-muted">{t('imageHint')}</p>
                    </div>
                    {attachments.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-3">
                            {attachments.map((attachment, index) => (
                                <div key={attachment.path} className="relative w-36 rounded-lg border border-hud-line p-2">
                                    <Image src={attachment.preview} alt={attachment.label} width={144} height={96} unoptimized className="h-24 w-full rounded object-cover" />
                                    <p className="mt-1 text-xs text-hud-muted">{attachment.label}</p>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        aria-label={t('removeImage')}
                                        className="absolute top-1 right-1 size-8"
                                        onClick={() => removeAttachment(index)}
                                    >
                                        <X aria-hidden className="size-4" />
                                    </Button>
                                </div>
                            ))}
                        </div>
                    )}
                </HudSection>
                <div className="flex flex-wrap items-center gap-3">
                    <Button type="submit" disabled={busy}>
                        {busy ? t('sending') : t('submit')}
                    </Button>
                    {notice && <p role="status" className="text-sm text-hud-muted">{notice}</p>}
                </div>
            </form>
        </HudFormPage>
    );
}
