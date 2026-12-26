import type { CallAvailability } from '@/types/media/call';

export type SessionEndReason = 'dm' | 'idle' | 'replaced';

export type LogLine = { key: string; params?: Record<string, string | number> };

export type SessionHeadline = {
    battles: number;
    victories: number;
    downed: number;
    crits: number;
    levelUps: number;
    loot: number;
    legs: number;
    questsCompleted: number;
    scenes: number;
};

export type Capped<T> = { items: T[]; more: number };

export type SessionSummary = {
    v: 1;
    durationMin: number;
    headline: SessionHeadline;
    battles: Capped<{
        id: string;
        name: string;
        outcome: 'victory' | 'defeat' | 'unfinished';
        rounds: number;
        downed: string[];
        crits: number;
    }>;
    heroes: Capped<{
        characterId: string;
        name: string;
        levelUps: number;
        logKeys: LogLine[];
        loot: { name: string; qty: number }[];
    }>;
    travel: { legs: number; rests: number; places: string[] };
    quests: Capped<{
        id: string;
        title: string;
        completed: boolean;
        objectivesDone: { title: string; dmOnly: boolean }[];
        dmOnly: boolean;
    }>;
    scenes: Capped<{ id: string; title: string; chapters: string[] }>;
    ai?: { text: string; model: string; at: string };
};

export type SessionStartState = {
    quests: { id: string; status: string; doneObjectiveIds: string[] }[];
    playedSections: { pageId: string; ids: string[] }[];
};

export type GameSessionView = {
    id: string;
    name: string;
    startedAt: string;
    endedAt: string | null;
    endReason: SessionEndReason | null;
};

export type ActiveSessionResponse = {
    session: Pick<GameSessionView, 'id' | 'name' | 'startedAt'> | null;
    call: CallAvailability;
};

export type SessionDetail = GameSessionView & {
    summary: SessionSummary | null;
};

export type SessionChangedEvent = {
    campaignId: string;
    sessionId: string;
    active: boolean;
};
