import { line, type LogDescriber, num } from '../log/describe';

export const describeDowntimeLog: LogDescriber = (kind, d) =>
    kind === 'downtime'
        ? line(d.undo ? 'downtimeUndo' : 'downtime', { days: num(d.days) })
        : null;
