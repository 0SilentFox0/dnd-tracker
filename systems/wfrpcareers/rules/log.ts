import { line, type LogDescriber, num } from '@/systems/wfrp/rules/public';

export const describeCareerLog: LogDescriber = (kind, d) => {
    switch (kind) {
        case 'advance':
            return d.undo
                ? line('advanceUndo', {
                      kind: String(d.kind),
                      key: String(d.key),
                      from: num(d.from),
                      to: num(d.to),
                      cost: num(d.cost),
                  })
                : null;
        case 'career_set':
            if (d.revert)
                return d.name
                    ? line('careerReverted', { name: String(d.name) })
                    : line('careerRevertedNoName');

            return line('careerSet', { name: String(d.name ?? '') });
        case 'career_advance':
            return line('careerAdvance', { tier: num(d.tier) });
        default:
            return null;
    }
};
