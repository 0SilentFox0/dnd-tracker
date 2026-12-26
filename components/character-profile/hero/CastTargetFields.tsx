'use client';

import { useTranslations } from 'next-intl';

import { ErrorState } from '@/components/common/states';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import type {
    useCastTargets,
    useTravelDestinations,
} from '@/lib/hooks/characters';

type CastTargets = ReturnType<typeof useCastTargets>;

/** Where a travel spell leads */
export function CastDestination({
    targets,
    destinations,
    marker,
}: {
    targets: CastTargets;
    destinations: ReturnType<typeof useTravelDestinations>;
    marker: { id: string; set(id: string): void };
}) {
    const t = useTranslations('characterProfile.spellBook');

    if (!targets.travels) return null;

    if (destinations.isError)
        return (
            <ErrorState
                error={destinations.error}
                onRetry={() => void destinations.refetch()}
            />
        );

    if (destinations.isPending) return null;

    const places = (destinations.data?.maps ?? []).flatMap((m) =>
        m.markers.map((k) => ({
            value: k.id,
            label: `${m.name} · ${k.name}`,
        }))
    );

    if (!places.length)
        return <span className="text-sm">{t('travelNoDestinations')}</span>;

    return (
        <SelectField
            aria-label={t('travelTo')}
            value={marker.id}
            onValueChange={marker.set}
            placeholder={t('travelTo')}
            options={places}
        />
    );
}

export function CastHeroTargets({ targets }: { targets: CastTargets }) {
    const t = useTranslations('characterProfile.spellBook');

    if (!targets.picks) return null;

    return (
        <fieldset className="flex w-full flex-wrap items-center gap-3">
            <legend className="sr-only">{t('castTargets')}</legend>
            {targets.heroes.map((hero) => (
                <Label
                    key={hero.id}
                    className="flex items-center gap-2 text-sm"
                >
                    <Checkbox
                        checked={targets.selected.includes(hero.id)}
                        onCheckedChange={() => targets.toggle(hero.id)}
                    />
                    {hero.name}
                </Label>
            ))}
        </fieldset>
    );
}
