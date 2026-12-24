import { CastSourceSelect } from './CastSourceSelect';
import { SlotSelect } from './SlotSelect';

import type { useSpellBook } from '@/lib/hooks/battle';

/** A spell with a grant names its source, any other one only its slot */
export function CastSource({
    book,
}: {
    book: ReturnType<typeof useSpellBook>;
}) {
    return book.view.sourceOptions.length > 0 ? (
        <CastSourceSelect book={book} />
    ) : (
        <SlotSelect book={book} />
    );
}
