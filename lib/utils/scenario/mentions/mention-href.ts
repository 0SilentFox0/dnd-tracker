import type { MentionType } from '@/types/campaign/scenario';

export function mentionHref(
    campaignId: string,
    type: MentionType,
    id: string
): string {
    if (type === 'battle') return `/campaigns/${campaignId}/battles/${id}`;

    if (type === 'marker')
        return `/campaigns/${campaignId}/dm/world?marker=${id}`;

    if (type === 'acquaintance')
        return `/campaigns/${campaignId}/acquaintances?focus=${id}`;

    const section = {
        unit: 'units',
        artifact: 'artifacts',
        character: 'characters',
        spell: 'spells',
    }[type];

    return `/campaigns/${campaignId}/dm/${section}/${id}`;
}
