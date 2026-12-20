import { xpForLevel } from '@/lib/constants/experience';
import { SESSION_SUMMARY_LIST_CAP } from '@/lib/constants/sessions';
import type {
    Capped,
    LogLine,
    SessionStartState,
    SessionSummary,
} from '@/types/sessions';

export const SUMMARY_LIST_CAP = SESSION_SUMMARY_LIST_CAP;

const HERO_LINES_CAP = 10;

const HERO_LOOT_CAP = 10;

const PLACES_CAP = 10;

export type SessionSources = {
    battles: {
        id: string;
        name: string;
        status: string;
        currentRound: number;
        startedAt: Date | null;
        completedAt: Date | null;
        winner: 'party' | 'enemies' | null;
    }[];
    battleEvents: {
        battleId: string;
        type: string;
        crit: boolean;
        downedNames: string[];
        createdAt: Date;
    }[];
    characterLogs: {
        characterId: string;
        characterName: string;
        kind: string;
        data: Record<string, unknown>;
        createdAt: Date;
    }[];
    inventory: {
        characterId: string;
        characterName?: string;
        kind: string;
        itemName: string | null;
        qty: number;
        createdAt: Date;
    }[];
    travel: {
        kind: string;
        rest: boolean;
        placeName: string | null;
        createdAt: Date;
    }[];
    quests: {
        id: string;
        title: string;
        status: string;
        visible: boolean;
        objectives: {
            id: string;
            title: string;
            completed: boolean;
            visible: boolean;
        }[];
    }[];
    scenes: {
        id: string;
        title: string;
        playedAt: Date | null;
        sections: { id: string; title: string; played: boolean }[];
    }[];
    startState: SessionStartState | null;
};

type Window = { start: Date; end: Date };

export type SummaryOptions = { levels: boolean };

type Describe = (log: {
    kind: string;
    data: Record<string, unknown>;
}) => LogLine | null;

const inWindow = (t: Date, w: Window) => t >= w.start && t < w.end;

function capped<T>(all: T[]): Capped<T> {
    return {
        items: all.slice(0, SUMMARY_LIST_CAP),
        more: Math.max(0, all.length - SUMMARY_LIST_CAP),
    };
}

function levelsCrossed(data: Record<string, unknown>): number {
    const { amount, total } = data;

    if (typeof amount !== 'number' || typeof total !== 'number' || amount <= 0)
        return 0;

    let crossed = 0;

    for (let level = 2; level <= 20; level++) {
        const need = xpForLevel(level);

        if (need !== null && total - amount < need && total >= need) crossed++;
    }

    return crossed;
}

function buildBattles(src: SessionSources, w: Window) {
    const events = src.battleEvents.filter((e) => inWindow(e.createdAt, w));

    return src.battles
        .filter(
            (b) =>
                b.startedAt !== null &&
                b.startedAt < w.end &&
                (b.completedAt === null || b.completedAt >= w.start)
        )
        .map((b) => {
            const own = events.filter((e) => e.battleId === b.id);

            const finished = b.completedAt !== null && b.completedAt < w.end;

            return {
                id: b.id,
                name: b.name,
                outcome: !finished
                    ? ('unfinished' as const)
                    : b.winner === 'party'
                      ? ('victory' as const)
                      : b.winner === 'enemies'
                        ? ('defeat' as const)
                        : ('unfinished' as const),
                rounds: b.currentRound,
                downed: [...new Set(own.flatMap((e) => e.downedNames))],
                crits: own.filter((e) => e.crit).length,
            };
        });
}

function buildHeroes(
    src: SessionSources,
    w: Window,
    describe: Describe,
    options: SummaryOptions
) {
    const heroes = new Map<
        string,
        {
            characterId: string;
            name: string;
            levelUps: number;
            logKeys: LogLine[];
            loot: Map<string, number>;
        }
    >();

    const hero = (characterId: string, name: string) => {
        let h = heroes.get(characterId);

        if (!h) {
            h = { characterId, name, levelUps: 0, logKeys: [], loot: new Map() };
            heroes.set(characterId, h);
        }

        return h;
    };

    const logs = src.characterLogs
        .filter((l) => inWindow(l.createdAt, w))
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    for (const l of logs) {
        const h = hero(l.characterId, l.characterName);

        if (l.kind === 'xp' && options.levels) h.levelUps += levelsCrossed(l.data);

        const line = describe(l);

        if (line && h.logKeys.length < HERO_LINES_CAP) h.logKeys.push(line);
    }

    const names = new Map(src.characterLogs.map((l) => [l.characterId, l.characterName]));

    for (const i of src.inventory) {
        if (!inWindow(i.createdAt, w) || i.qty <= 0 || !i.itemName) continue;

        const name = i.characterName ?? names.get(i.characterId);

        if (name === undefined) continue;

        const loot = hero(i.characterId, name).loot;

        loot.set(i.itemName, (loot.get(i.itemName) ?? 0) + i.qty);
    }

    return [...heroes.values()].map((h) => ({
        ...h,
        loot: [...h.loot].map(([name, qty]) => ({ name, qty })),
    }));
}

function buildQuests(src: SessionSources) {
    const start = src.startState;

    if (!start) return [];

    return src.quests.flatMap((q) => {
        const before = start.quests.find((s) => s.id === q.id);

        const completed =
            q.status === 'completed' && before?.status !== 'completed';

        const done = q.objectives.filter(
            (o) => o.completed && !before?.doneObjectiveIds.includes(o.id)
        );

        if (!completed && done.length === 0) return [];

        return [
            {
                id: q.id,
                title: q.title,
                completed,
                objectivesDone: done
                    .slice(0, SUMMARY_LIST_CAP)
                    .map((o) => ({ title: o.title, dmOnly: !o.visible })),
                dmOnly:
                    !q.visible ||
                    (!completed && done.every((o) => !o.visible)),
            },
        ];
    });
}

function buildScenes(src: SessionSources, w: Window) {
    const start = src.startState;

    return src.scenes.flatMap((p) => {
        const known = new Set(
            start?.playedSections.find((s) => s.pageId === p.id)?.ids ?? []
        );

        const fresh = start
            ? p.sections.filter((s) => s.played && !known.has(s.id))
            : [];

        const played = p.playedAt !== null && inWindow(p.playedAt, w);

        if (!played && fresh.length === 0) return [];

        return [
            {
                id: p.id,
                title: p.title,
                chapters: fresh.slice(0, SUMMARY_LIST_CAP).map((s) => s.title),
            },
        ];
    });
}

export function buildSessionSummary(
    src: SessionSources,
    window: Window,
    describe: Describe,
    options: SummaryOptions = { levels: true }
): SessionSummary {
    const battles = buildBattles(src, window);

    const heroes = buildHeroes(src, window, describe, options);

    const quests = buildQuests(src);

    const scenes = buildScenes(src, window);

    const travel = src.travel.filter((t) => inWindow(t.createdAt, window));

    const legs = travel.filter((t) => t.kind === 'travel');

    const places = [
        ...new Set(
            legs.flatMap((t) => (t.placeName ? [t.placeName] : []))
        ),
    ];

    return {
        v: 1,
        durationMin: Math.round(
            (window.end.getTime() - window.start.getTime()) / 60_000
        ),
        headline: {
            battles: battles.length,
            victories: battles.filter((b) => b.outcome === 'victory').length,
            downed: battles.reduce((n, b) => n + b.downed.length, 0),
            crits: battles.reduce((n, b) => n + b.crits, 0),
            levelUps: heroes.reduce((n, h) => n + h.levelUps, 0),
            loot: heroes.reduce(
                (n, h) => n + h.loot.reduce((m, l) => m + l.qty, 0),
                0
            ),
            legs: legs.length,
            questsCompleted: quests.filter((q) => q.completed).length,
            scenes: scenes.length,
        },
        battles: capped(
            battles.map((b) => ({
                ...b,
                downed: b.downed.slice(0, SUMMARY_LIST_CAP),
            }))
        ),
        heroes: capped(
            heroes
                .filter(
                    (h) =>
                        h.levelUps > 0 || h.logKeys.length > 0 || h.loot.length > 0
                )
                .map((h) => ({ ...h, loot: h.loot.slice(0, HERO_LOOT_CAP) }))
        ),
        travel: {
            legs: legs.length,
            rests: travel.filter((t) => t.rest).length,
            places: places.slice(0, PLACES_CAP),
        },
        quests: capped(quests),
        scenes: capped(scenes),
    };
}
