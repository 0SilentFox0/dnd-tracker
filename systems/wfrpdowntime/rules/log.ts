import { line, type LogDescriber, num } from '@/systems/wfrp/rules/public';

export const describeDowntimeLog: LogDescriber = (kind, d) =>
    kind === 'downtime'
        ? line(d.undo ? 'downtimeUndo' : 'downtime', { days: num(d.days) })
        : null;
