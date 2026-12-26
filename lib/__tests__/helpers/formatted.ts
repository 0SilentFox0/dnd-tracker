import { createRequire } from 'node:module';
import path from 'node:path';
import { format, type Options } from 'prettier';

const ROOT = path.resolve(__dirname, '../../..');

// the tailwind plugin only sorts class names, it moves no line
const {
    plugins: _plugins,
    tailwindStylesheet: _tailwind,
    ...options
} = createRequire(path.join(ROOT, 'package.json'))(
    './.prettierrc.cjs'
) as Options & Record<string, unknown>;

/** A formatted line is never this short on average, so a smaller file cannot pass the limit */
const CHARS_PER_LINE = 16;

/** The code as the project's formatter writes it, so a wide line does not count as one; unchanged when it cannot pass `limit` */
export const formattedForLimit = async (
    code: string,
    file: string,
    limit: number
): Promise<string> =>
    code.length <= limit * CHARS_PER_LINE
        ? code
        : format(code, { ...options, filepath: path.join(ROOT, file) });
