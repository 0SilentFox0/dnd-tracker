import type { SessionSummary } from '@/types/campaign/sessions';

export const RETELL_MAX_CHARS = 4000;

type Translate = (key: string, params?: Record<string, string | number>) => string;

export type RetellPromptInput = {
    summary: SessionSummary;
    instructions: string | null;
    language: string;
    translate: Translate;
};

export const retellSystem = (language: string) =>
    [
        'You retell one finished tabletop RPG session for the players, as a short narrative recap.',
        `Write in ${language}.`,
        'Use only the facts in the session data; never invent events, names or outcomes.',
        'Entries marked (DM only) are hidden from players: do not reveal or hint at them.',
        `At most ${RETELL_MAX_CHARS} characters, plain text, no headings or lists.`,
    ].join('\n');

export function buildRetellPrompt({
    summary,
    instructions,
    language,
    translate,
}: RetellPromptInput): string {
    const { ai: _ai, ...data } = summary;

    const lines: string[] = [`Duration: ${data.durationMin} minutes`];

    for (const b of data.battles.items) {
        lines.push(
            `Battle "${b.name}": ${b.outcome}, ${b.rounds} rounds, ${b.crits} crits` +
                (b.downed.length ? `, downed: ${b.downed.join(', ')}` : '')
        );
    }

    for (const h of data.heroes.items) {
        const parts = [
            h.levelUps > 0 ? `${h.levelUps} level-ups` : '',
            ...h.logKeys.map((l) => translate(l.key, l.params)),
            ...h.loot.map((i) => `loot ${i.name} x${i.qty}`),
        ].filter(Boolean);

        lines.push(`Hero ${h.name}${parts.length ? `: ${parts.join('; ')}` : ''}`);
    }

    if (data.travel.legs || data.travel.rests)
        lines.push(
            `Travel: ${data.travel.legs} legs, ${data.travel.rests} rests` +
                (data.travel.places.length
                    ? `, places: ${data.travel.places.join(' -> ')}`
                    : '')
        );

    for (const q of data.quests.items) {
        lines.push(
            `Quest "${q.title}"${q.dmOnly ? ' (DM only)' : ''}: ${q.completed ? 'completed' : 'progressed'}` +
                (q.objectivesDone.length
                    ? `, done: ${q.objectivesDone
                          .map((o) => (o.dmOnly ? `(DM only) ${o.title}` : o.title))
                          .join('; ')}`
                    : '')
        );
    }

    for (const s of data.scenes.items) {
        lines.push(
            `Scene "${s.title}"` +
                (s.chapters.length ? `: ${s.chapters.join(', ')}` : '')
        );
    }

    return [
        retellSystem(language),
        ...(instructions
            ? ['', 'Campaign instructions from the DM:', instructions]
            : []),
        '',
        'Session data:',
        ...lines,
    ].join('\n');
}
