import {
    getTranslator,
    isLocale,
    LOCALES,
    prisma,
} from '@/lib/server/systems/kit';
import {
    CAREER_CLASSES,
    type CareerClass,
    type StartingItem,
    type StartingTrapping,
} from '@/systems/wfrp/rules/creation';

// the book writes class names in the plural
const nameKey = (name: string) => name.trim().toLowerCase().replace(/s$/, '');

/** Knows a class by its name in every language: content keeps the one it came in. */
export async function careerClassReader(): Promise<
    (name: string | null | undefined) => CareerClass | undefined
> {
    const texts = await Promise.all(
        LOCALES.map((locale) => getTranslator(locale, 'wfrpTrappings'))
    );

    const byName = new Map(
        texts.flatMap((t) =>
            CAREER_CLASSES.map((c) => [nameKey(t(`classes.${c}`)), c] as const)
        )
    );

    return (name) => (name ? byName.get(nameKey(name)) : undefined);
}

export async function startingKit(
    campaignId: string,
    kit: readonly StartingTrapping[]
): Promise<StartingItem[]> {
    if (!kit.length) return [];

    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { locale: true },
    });

    const t = await getTranslator(
        isLocale(campaign?.locale) ? campaign.locale : 'en',
        'wfrpTrappings'
    );

    return kit.map(({ key, quantity }) => ({
        name: t(`items.${key}`),
        quantity,
    }));
}
