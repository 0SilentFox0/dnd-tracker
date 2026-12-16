import { useTranslations } from 'next-intl';

import type { CheckoutReturn } from '@/lib/hooks/billing';

export function CheckoutBanner({ returned }: { returned: CheckoutReturn }) {
    const t = useTranslations('billing');

    if (!returned) return null;

    return (
        <p role="status" className="ds-inset px-4 py-3 text-sm text-hud-soft">
            {t(`checkout.${returned}`)}
        </p>
    );
}
