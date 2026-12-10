import { spellBrief, unitBrief } from './briefs';
import { doneNames, parseKind, readTemplateRows } from './content';

const USAGE = 'usage: tsx scripts/content/profiles/list-names.ts <units|spells> <template> [--todo]';

const [, , rawKind, template, ...flags] = process.argv;

if (!template) {
    console.error(USAGE);
    process.exit(1);
}

const kind = parseKind(rawKind);

const done = flags.includes('--todo') ? doneNames(kind, template) : new Set<string>();

const brief = kind === 'units' ? unitBrief : spellBrief;

const out = readTemplateRows(kind, template)
    .filter((row) => !done.has(row.name))
    .map((row) => ({ name: row.name, brief: brief(row) }));

console.log(JSON.stringify(out, null, 1));
