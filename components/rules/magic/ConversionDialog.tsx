'use client';

import { ConversionTable } from './ConversionTable';

import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import type { ConversionRequest } from '@/lib/hooks/rules-form';
import { useText } from '@/lib/i18n/react/use-text';
import { useTranslator } from '@/lib/i18n/react/use-translator';

export function ConversionDialog({ request }: { request: ConversionRequest }) {
    const t = useTranslator('rulesBuilder');

    const tv = useTranslator('validation');

    const text = useText();

    const { data, stale, names, confirm, cancel } = request;

    if (!data) return null;

    const pay = (kind: typeof data.from, side: 'before' | 'after') => {
        const own = names[side];

        if (own) return text(own);

        return kind === 'system' &&
            data.heroes.some((h) => h[side].kind === 'slots')
            ? t('magic.convert.slots')
            : t(`magic.pay.${kind}.label`);
    };

    return (
        <ResponsiveDialog
            open
            onOpenChange={(open) => !open && cancel()}
            title={t('magic.convert.title')}
            description={`${pay(data.from, 'before')} → ${pay(data.to, 'after')}`}
            size="lg"
            hud
            footer={
                <>
                    <Button type="button" variant="outline" onClick={cancel}>
                        {t('history.cancel')}
                    </Button>
                    <Button
                        type="button"
                        disabled={data.inBattle}
                        onClick={confirm}
                    >
                        {t('magic.convert.confirm')}
                    </Button>
                </>
            }
        >
            <div className="space-y-3">
                {stale && (
                    <p role="alert" className="text-destructive">
                        {tv('magicConversionStale')}
                    </p>
                )}
                <ConversionTable conversion={data} />
                {data.persists && (
                    <p className="text-sm text-hud-muted">
                        {t('magic.convert.note')}
                    </p>
                )}
                {data.inBattle && (
                    <p role="alert" className="text-destructive">
                        {t('history.blocked.paymentInBattle')}
                    </p>
                )}
            </div>
        </ResponsiveDialog>
    );
}
