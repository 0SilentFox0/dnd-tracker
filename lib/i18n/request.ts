import { getRequestConfig } from 'next-intl/server';

import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getRequestTimeZone } from '@/lib/i18n/locale/request-time-zone';
import { loadMessages } from '@/lib/i18n/scopes/messages';

export default getRequestConfig(async () => {
    const [locale, timeZone] = await Promise.all([
        getRequestLocale(),
        getRequestTimeZone(),
    ]);

    return {
        locale,
        timeZone,
        messages: await loadMessages(locale, ['common', 'validation']),
        getMessageFallback: ({ namespace, key }) =>
            namespace ? `${namespace}.${key}` : key,
        onError: (error) => {
            if (process.env.NODE_ENV !== 'production')
                console.warn(error.message);
        },
    };
});
