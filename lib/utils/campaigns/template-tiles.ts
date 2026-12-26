import { DEFAULT_TEMPLATE_LOCALE } from '@/lib/constants/campaign/campaigns';
import {
    groupTemplates,
    pickVariant,
} from '@/lib/utils/campaigns/template-variants';
import type { TemplateCover } from '@/lib/utils/templates/manifest';
import {
    DEFAULT_TEMPLATE_KEY,
    isCanonicalTemplate,
    templateKeyOf,
    templateOf,
} from '@/lib/utils/templates/registry';
import type {
    TemplateCard,
    TemplateSelection,
} from '@/types/campaign/campaigns';

export interface TileLanguage {
    code: string;
    selection: TemplateSelection;
    active: boolean;
}

export interface TemplateTileModel {
    key: string;
    card: TemplateCard;
    selected: boolean;
    recommended: boolean;
    cover?: TemplateCover;
    languages: TileLanguage[];
}

export interface TileContext {
    selectedId?: string | null;
    contentLocale?: string;
    uiLocale: string;
}

export const defaultContentLocale = (
    locales: readonly string[],
    uiLocale: string
): string => (locales.includes(uiLocale) ? uiLocale : DEFAULT_TEMPLATE_LOCALE);

export const contentLocalesOf = (card: TemplateCard): readonly string[] =>
    isCanonicalTemplate(card) ? (card.availableLocales ?? []) : [];

export const isRecommendedTemplate = (card: TemplateCard): boolean =>
    templateKeyOf(card) === DEFAULT_TEMPLATE_KEY &&
    (card.locale == null || card.locale === DEFAULT_TEMPLATE_LOCALE);

const coverOf = (card: TemplateCard): TemplateCover | undefined => {
    const key = templateKeyOf(card);

    return key ? templateOf(key)?.cover : undefined;
};

const EMPTY_SUFFIX = '-empty';

// Keeps each "-empty" variant right after its full template.
function emptyAfterBase(tiles: TemplateTileModel[]): TemplateTileModel[] {
    const keyOf = (tile: TemplateTileModel) =>
        templateKeyOf(tile.card) ?? tile.key;

    const empties = new Map(
        tiles
            .filter((tile) => keyOf(tile).endsWith(EMPTY_SUFFIX))
            .map((tile) => [keyOf(tile).slice(0, -EMPTY_SUFFIX.length), tile])
    );

    const ordered = tiles
        .filter((tile) => !keyOf(tile).endsWith(EMPTY_SUFFIX))
        .flatMap((tile) => {
            const empty = empties.get(keyOf(tile));

            empties.delete(keyOf(tile));

            return empty ? [tile, empty] : [tile];
        });

    return [...ordered, ...empties.values()];
}

export function buildOfficialTiles(
    cards: TemplateCard[],
    ctx: TileContext
): TemplateTileModel[] {
    const tiles = groupTemplates(cards).map((group) => {
        const picked = Object.values(group.cards).find(
            (c) => c.id === ctx.selectedId
        );

        const card = picked ?? pickVariant(group, ctx.uiLocale);

        const locales = contentLocalesOf(card);

        const activeLocale =
            (picked && ctx.contentLocale) ||
            defaultContentLocale(locales, ctx.uiLocale);

        const languages: TileLanguage[] =
            locales.length > 0
                ? locales.map((code) => ({
                      code,
                      selection: {
                          templateId: card.id,
                          contentLocale:
                              code as TemplateSelection['contentLocale'],
                      },
                      active: code === activeLocale,
                  }))
                : group.locales.map((code) => ({
                      code,
                      selection: { templateId: group.cards[code].id },
                      active: group.cards[code].id === card.id,
                  }));

        return {
            key: group.key,
            card,
            selected: !!picked,
            recommended: isRecommendedTemplate(card),
            cover: coverOf(card),
            languages,
        };
    });

    return emptyAfterBase(tiles);
}

export const buildOwnTiles = (
    cards: TemplateCard[],
    selectedId: string | null | undefined
): TemplateTileModel[] =>
    cards.map((card) => ({
        key: card.id,
        card,
        selected: card.id === selectedId,
        recommended: false,
        cover: coverOf(card),
        languages: [],
    }));
