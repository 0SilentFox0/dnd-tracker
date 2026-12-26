'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { ImagePlus, X } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import { HudFormPage, HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { FileButton } from '@/components/ui/file-button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FEEDBACK_MAX_MESSAGE_CHARS } from '@/lib/constants/platform/feedback';
import { useFeedbackForm } from '@/lib/hooks/feedback';

export function FeedbackClient() {
    const t = useTranslations('feedback');

    const { message, messageRef, images, state, submit } = useFeedbackForm();

    return (
        <HudFormPage header={{ title: t('title'), aside: t('subtitle') }}>
            <form
                onSubmit={(event) => void submit(event)}
                className="space-y-4"
            >
                <HudSection title={t('message')}>
                    <Label htmlFor="feedback-message">{t('message')}</Label>
                    <Textarea
                        ref={messageRef}
                        id="feedback-message"
                        value={message.value}
                        onChange={(event) => message.set(event.target.value)}
                        placeholder={t('messagePlaceholder')}
                        maxLength={FEEDBACK_MAX_MESSAGE_CHARS}
                        rows={8}
                        required
                    />
                    <p className="text-right text-xs text-hud-muted">
                        {message.value.length}/{FEEDBACK_MAX_MESSAGE_CHARS}
                    </p>
                </HudSection>
                <HudSection title={t('images')}>
                    <div className="flex flex-wrap items-center gap-3">
                        <FileButton
                            accept="image/png,image/jpeg,image/webp"
                            inputLabel={t('addImages')}
                            disabled={
                                state.busy || state.uploading || !images.canAdd
                            }
                            variant="outline"
                            size="sm"
                            onFile={(file) => void images.add(file)}
                        >
                            <ImagePlus aria-hidden className="size-4" />
                            {t('addImages')}
                        </FileButton>
                        <p className="text-xs text-hud-muted">
                            {t('imageHint')}
                        </p>
                    </div>
                    {images.items.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-3">
                            {images.items.map((attachment, index) => (
                                <div
                                    key={attachment.path}
                                    className="relative w-36 rounded-lg border border-hud-line p-2"
                                >
                                    <Image
                                        src={attachment.preview}
                                        alt={attachment.label}
                                        width={144}
                                        height={96}
                                        unoptimized
                                        className="h-24 w-full rounded-lg object-cover"
                                    />
                                    <p className="mt-1 text-xs text-hud-muted">
                                        {attachment.label}
                                    </p>
                                    <HudIconButton
                                        type="button"
                                        size="sm"
                                        aria-label={t('removeImage')}
                                        className="absolute top-1 right-1"
                                        onClick={() => images.remove(index)}
                                    >
                                        <X aria-hidden className="size-4" />
                                    </HudIconButton>
                                </div>
                            ))}
                        </div>
                    )}
                </HudSection>
                <div className="flex flex-wrap items-center gap-3">
                    <Button type="submit" disabled={state.busy}>
                        {state.busy ? t('sending') : t('submit')}
                    </Button>
                    {state.notice && (
                        <p role="status" className="text-sm text-hud-muted">
                            {t(state.notice)}
                        </p>
                    )}
                </div>
            </form>
        </HudFormPage>
    );
}
