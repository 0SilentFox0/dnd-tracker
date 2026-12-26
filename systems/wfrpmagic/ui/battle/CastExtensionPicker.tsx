import type { CastTestProps } from '@/components/systems/types';
import { editionOf } from '@/systems/wfrp/rules/public';
import { castChoices } from '@/systems/wfrp/ui/public';
import { isPrayerKind } from '@/systems/wfrpmagic/rules/cast-test/targets';
import { NO_OVERCAST_KINDS } from '@/systems/wfrpmagic/rules/constants';
import { overcastDirections } from '@/systems/wfrpmagic/rules/overcast/overcast';
import { prayerDirections } from '@/systems/wfrpmagic/rules/overcast/prayer-overcast';
import { OvercastPicker } from '@/systems/wfrpmagic/ui/battle/OvercastPicker';
import { PrayerOvercastPicker } from '@/systems/wfrpmagic/ui/battle/PrayerOvercastPicker';

/** Success levels declared ahead of the roll: they widen the aim, so the page of the spell offers them as well as the test */
export function CastExtensionPicker({
    book: { state, view, actions },
}: CastTestProps) {
    const { caster, selected, rules } = view;

    const magic = selected?.casting?.magic;

    if (
        !view.cast ||
        !caster ||
        !magic ||
        editionOf(rules).magicModel !== 'canon5e'
    )
        return null;

    const choices = castChoices(state.castSystem, (slot) =>
        actions.setCastSystem(slot ?? null)
    );

    if (isPrayerKind(magic.kind)) {
        const directions = prayerDirections(magic.kind, selected);

        return (
            directions.length > 0 && (
                <PrayerOvercastPicker
                    value={choices.prayer}
                    directions={directions}
                    onChange={(prayer) => choices.set({ prayer })}
                />
            )
        );
    }

    const directions = NO_OVERCAST_KINDS.has(magic.kind)
        ? []
        : overcastDirections(magic, selected);

    return (
        directions.length > 0 && (
            <OvercastPicker
                caster={caster}
                value={choices.overcast}
                directions={directions}
                onChange={(overcast) => choices.set({ overcast })}
            />
        )
    );
}
