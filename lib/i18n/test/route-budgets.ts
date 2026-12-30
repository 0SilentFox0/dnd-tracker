import type { RouteKey } from '@/lib/i18n/scopes/route-scopes';

/** uk gzip budget (KB) per deepest RouteScope key: base + whatsNew + packs of the whole layout chain. The base holds the names and summaries of all modules, so every row moves with it */
export const ROUTE_BUDGETS_KB: Partial<Record<RouteKey, number>> = {
    '[id]': 34,
    '[id]/acquaintances': 47,
    // the scale rows, effects and result card of stage 4
    '[id]/battles': 121,
    '[id]/character': 74,
    '[id]/character/draft': 85,
    '[id]/character/edit': 74,
    '[id]/character/new': 85,
    '[id]/dm/ai': 30,
    '[id]/dm/artifacts': 66,
    '[id]/dm/artifacts/[artifactId]': 83,
    '[id]/dm/artifacts/new': 83,
    '[id]/dm/assistant': 30,
    '[id]/dm/backgrounds': 83,
    '[id]/dm/backgrounds/[backgroundId]': 83,
    '[id]/dm/battles': 87,
    '[id]/dm/characters': 69,
    '[id]/dm/characters/[characterId]': 69,
    '[id]/dm/characters/new': 79,
    '[id]/dm/classes': 84,
    '[id]/dm/classes/[classId]': 84,
    '[id]/dm/compendium': 67,
    '[id]/dm/feats': 66,
    '[id]/dm/feats/[featId]': 83,
    '[id]/dm/graph': 31,
    '[id]/dm/maps': 45,
    '[id]/dm/maps/[mapId]': 97,
    '[id]/dm/music': 27,
    '[id]/dm/print': 84,
    '[id]/dm/races': 82,
    '[id]/dm/races/[raceId]': 83,
    // the block previews are real battle components, plus the full editor's own texts
    '[id]/dm/interface': 94,
    '[id]/rules': 29,
    // the campaign mechanics builder embeds the ability editor; its scales section edits them
    '[id]/dm/rules': 68.7,
    // screen-reader texts of section drag and drop (scenarioDesk.sections.sort)
    '[id]/dm/scenario': 59,
    '[id]/dm/show': 50,
    '[id]/dm/spell-groups': 67,
    '[id]/dm/spell-groups/[groupId]': 67,
    '[id]/dm/spells': 39,
    '[id]/dm/spells/[spellId]': 62,
    '[id]/dm/spells/[spellId]/edit': 74,
    '[id]/dm/spells/new': 74,
    '[id]/dm/system': 84,
    '[id]/dm/units': 54,
    '[id]/dm/units/[unitId]': 57,
    '[id]/dm/units/[unitId]/edit': 78,
    '[id]/dm/units/new': 78,
    '[id]/dm/world': 58,
    // the world scope plus the layout editor's texts; estimated, not measured
    '[id]/dm/world/interface': 60,
    '[id]/journal': 47,
    '[id]/show': 47,
    '[id]/world': 49,
    list: 28,
    new: 28,
    '[id]/dm/sessions/[sessionId]': 28,
};

/** uk gzip budget (KB) of a route plus one role's extra namespaces, keyed `route:role` */
export const ROLE_BUDGETS_KB: Record<string, number> = {
    '[id]:player': 62.2,
};
