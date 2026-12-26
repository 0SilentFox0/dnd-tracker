'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { imageUrlSchema } from '@/lib/schemas/campaign/show-layers';
import { isHttpsUrl } from '@/lib/utils/common/image-url';

export function SlideUrlDialog({
    open,
    onOpenChange,
    onAdd,
}: {
    open: boolean;
    onOpenChange(open: boolean): void;
    onAdd(url: string): void;
}) {
    const t = useTranslations('show');

    const te = useTranslations('showEditor');

    const tc = useTranslations('common');

    const [url, setUrl] = useState('');

    const valid = imageUrlSchema.safeParse(url).success && isHttpsUrl(url);

    const showError = url.trim() !== '' && !valid;

    const add = () => {
        if (!valid) return;

        onAdd(url);
        setUrl('');
        onOpenChange(false);
    };

    return (
        <ResponsiveDialog
            hud
            open={open}
            onOpenChange={onOpenChange}
            title={te('workspace.urlTitle')}
            footer={
                <Button
                    type="submit"
                    form="add-slide-url-form"
                    disabled={!valid}
                >
                    {tc('actions.add')}
                </Button>
            }
        >
            <form
                id="add-slide-url-form"
                onSubmit={(e) => {
                    e.preventDefault();

                    add();
                }}
            >
                <Input
                    aria-label={t('addSlides.urlLabel')}
                    placeholder={t('addSlides.urlLabel')}
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    aria-invalid={showError || undefined}
                />
                {showError && (
                    <p role="alert" className="mt-1 text-xs text-hud-muted">
                        {te('workspace.urlInvalid')}
                    </p>
                )}
            </form>
        </ResponsiveDialog>
    );
}
