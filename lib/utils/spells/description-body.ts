const isHeaderLine = (line: string) => {
    const parts = line.split(' · ');

    return (
        parts.length >= 5 && parts.filter((p) => p.includes(': ')).length >= 4
    );
};

export function spellDescriptionBody(description: string): string {
    const [first, ...rest] = description.split('\n');

    if (!isHeaderLine(first)) return description;

    return rest.join('\n').replace(/^\n+/, '');
}

export interface SpellHeaderFacts {
    school: string;
    time: string;
    range: string;
    components: string;
    duration: string;
    classes: string[];
}

const valueOf = (part = ''): string => {
    const at = part.indexOf(': ');

    return (at < 0 ? part : part.slice(at + 2)).trim();
};

export function spellHeaderFacts(description: string): SpellHeaderFacts | null {
    const [first = ''] = description.split('\n');

    if (!isHeaderLine(first)) return null;

    const parts = first.split(' · ');

    return {
        school: parts[0].trim(),
        time: valueOf(parts[1]),
        range: valueOf(parts[2]),
        components: valueOf(parts[3]),
        duration: valueOf(parts[4]),
        classes: parts[5]
            ? valueOf(parts[5])
                  .split(',')
                  .map((c) => c.trim())
                  .filter(Boolean)
            : [],
    };
}
