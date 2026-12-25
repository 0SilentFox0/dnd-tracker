import { CastSource } from './CastSource';

import { useSystemBattleUi } from '@/components/battle/use-system-battle-ui';
import type { useSpellBook } from '@/lib/hooks/battle';

/** What the caster settles before the aim: the source of the spell and, where the system has it, the declared extension */
export function CastDeclaration({
    book,
    preparing,
}: {
    book: ReturnType<typeof useSpellBook>;
    preparing: boolean;
}) {
    const { CastExtension } = useSystemBattleUi();

    return (
        <>
            <CastSource book={book} />
            {CastExtension && book.view.cast && !preparing && (
                <CastExtension book={book} />
            )}
        </>
    );
}
