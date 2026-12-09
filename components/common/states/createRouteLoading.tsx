import { getTranslations } from 'next-intl/server';

import { LoadingState, type LoadingVariant } from './LoadingState';

import { HudPage } from '@/components/hud/page';

type PageWidth = Parameters<typeof HudPage>[0]['width'];

type LoadingLabel = 'generic' | 'list' | 'detail' | 'form' | 'character';

/** Builds a `loading.tsx` default export: HudPage + skeleton variant, label from `common.loading.*` */
export function createRouteLoading({
    variant,
    label = 'generic',
    width,
    count = 6,
}: {
    variant: LoadingVariant;
    label?: LoadingLabel;
    width?: PageWidth;
    count?: number;
}) {
    return async function RouteLoading() {
        const t = await getTranslations('common');

        return (
            <HudPage width={width} className="print:hidden">
                <LoadingState
                    variant={variant}
                    count={count}
                    label={t(`loading.${label}`)}
                />
            </HudPage>
        );
    };
}
