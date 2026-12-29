import type { useTranslations } from 'next-intl';

import type { HudRefusal } from '@/lib/utils/common/hud-layout';

export function refusalText<Key extends string>(
    t: ReturnType<typeof useTranslations<'battleInterface'>>,
    refusal: HudRefusal<Key>,
    nameOf: (key: Key) => string
) {
    switch (refusal.reason) {
        case 'busy':
            return t('editor.refuse.busy', {
                names: refusal.names.map(nameOf).join(', '),
            });
        case 'max':
        case 'min':
            return t(`editor.refuse.${refusal.reason}`, { px: refusal.px });
        case 'copyKept':
        case 'noZone':
        case 'noSelection':
            return t(`editor.refuse.${refusal.reason}`);
        default:
            return t(`editor.refuse.${refusal.reason}`, {
                name: nameOf(refusal.name),
            });
    }
}
