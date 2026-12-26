import { EntityPortrait } from '@/components/common/entity/images/EntityPortrait';
import type { UnitCardModel } from '@/lib/utils/units/view/card-model';

export function UnitPagePortrait({ card }: { card: UnitCardModel }) {
    return (
        <EntityPortrait
            arched
            src={card.avatar}
            name={card.name}
            className="mx-auto aspect-[3/4] min-h-0 w-full max-w-72 self-start md:sticky md:top-4 md:max-w-none"
        />
    );
}
