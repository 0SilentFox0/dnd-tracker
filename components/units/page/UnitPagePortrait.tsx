import { EntityPortrait } from '@/components/common/entity/EntityPortrait';
import type { UnitCardModel } from '@/lib/utils/units/card-model';

export function UnitPagePortrait({ card }: { card: UnitCardModel }) {
    return (
        <EntityPortrait
            arched
            src={card.avatar}
            name={card.name}
            className="min-h-72 md:min-h-96"
        />
    );
}
