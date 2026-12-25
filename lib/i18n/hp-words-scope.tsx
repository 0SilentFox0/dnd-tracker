import type { Locale } from './config';
import { ExtendMessages } from './extend-messages';
import { hpRulesOf } from './hp-words';
import type { SystemScopeInput } from './system-scope';

export function HpWordsScope({
    system,
    locale,
    children,
}: {
    system: SystemScopeInput | null;
    locale: Locale;
    children: React.ReactNode;
}) {
    const rules = hpRulesOf(system, locale);

    return rules ? (
        <ExtendMessages messages={{}} hpRules={rules}>
            {children}
        </ExtendMessages>
    ) : (
        <>{children}</>
    );
}
