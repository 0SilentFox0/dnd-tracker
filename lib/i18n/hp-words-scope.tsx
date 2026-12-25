import { ExtendMessages } from './extend-messages';
import { hpRulesOf } from './hp-words';
import { getRequestLocale } from './request-locale';
import type { SystemScopeInput } from './system-scope';

export async function HpWordsScope({
    system,
    children,
}: {
    system: SystemScopeInput | null;
    children: React.ReactNode;
}) {
    const rules = hpRulesOf(system, await getRequestLocale());

    return rules ? (
        <ExtendMessages messages={{}} hpRules={rules}>
            {children}
        </ExtendMessages>
    ) : (
        <>{children}</>
    );
}
