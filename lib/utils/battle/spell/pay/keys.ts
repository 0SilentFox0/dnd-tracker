const MAGIC_PREFIX = 'pool:magic:';

export const MANA_KEY = `${MAGIC_PREFIX}mana`;

export const COPY_PREFIX = `${MAGIC_PREFIX}copy:`;

export const spellUseKey = (spellId: string) => `${MAGIC_PREFIX}use:${spellId}`;

export const copyKey = (level: number, spellId: string) =>
    `${COPY_PREFIX}${level}:${spellId}`;

export const USE_PREFIX = spellUseKey('');

/** The parts of `<level>:<spellId>`, how a prepared copy is named on the sheet and after `COPY_PREFIX` */
export function splitCopy(ref: string): { level: number; spellId: string } {
    const [level, ...id] = ref.split(':');

    return { level: Number(level), spellId: id.join(':') };
}

export const isMagicPool = (key: string): boolean =>
    key.startsWith(MAGIC_PREFIX);
