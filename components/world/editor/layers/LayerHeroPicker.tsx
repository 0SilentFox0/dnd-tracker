'use client';

import { useTranslations } from 'next-intl';

import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import type { RosterHero } from '@/types/characters/roster';

interface LayerHeroPickerProps {
    heroes: Pick<RosterHero, 'id' | 'name'>[];
    selected: string[];
    onToggle(heroId: string, on: boolean): void;
}

export function LayerHeroPicker({
    heroes,
    selected,
    onToggle,
}: LayerHeroPickerProps) {
    const t = useTranslations('world.layers');

    if (heroes.length === 0)
        return <p className="text-sm text-hud-muted">{t('noHeroes')}</p>;

    return (
        <fieldset className="space-y-1">
            <legend className="mb-1 text-sm text-hud-muted">
                {t('heroes')}
            </legend>
            {heroes.map((hero) => (
                <Label
                    variant="plain"
                    key={hero.id}
                    className="flex min-h-9 items-center gap-2.5 text-base pointer-coarse:min-h-11"
                >
                    <Checkbox
                        checked={selected.includes(hero.id)}
                        onCheckedChange={(v) => onToggle(hero.id, v === true)}
                    />
                    {hero.name}
                </Label>
            ))}
        </fieldset>
    );
}
