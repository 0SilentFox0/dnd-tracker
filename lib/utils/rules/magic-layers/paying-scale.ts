import type { Ruleset } from '@/lib/utils/rules/schema';

type Listed = { enabled: boolean; appliesTo: string };

/** A scale that is on and that heroes have */
export const canPaySpells = (s: Listed) =>
    s.enabled && s.appliesTo !== 'units';

/** The scale heroes pay spells with, when there is one that can */
export function payingScale(
    rules: Partial<Pick<Ruleset, 'scales' | 'magicLayers'>>
) {
    const chosen = rules.magicLayers?.scale;

    const scale = rules.scales?.list.find((s) => s.id === chosen?.id);

    return chosen && scale && canPaySpells(scale)
        ? { scale, change: chosen.change }
        : undefined;
}
