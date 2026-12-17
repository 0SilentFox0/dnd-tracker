// skips table rows and rules; strips heading/list/emphasis markers
export function slideTextLead(text: string | undefined): string {
    for (const raw of (text ?? '').split('\n')) {
        const line = raw.trim();

        if (!line || line.startsWith('|') || /^[-*_]{3,}$/.test(line)) continue;

        return line
            .replace(/^(#{1,6}|[-*+]|\d+\.|>)\s+/, '')
            .replace(/[*_`]+/g, '')
            .trim();
    }

    return '';
}
