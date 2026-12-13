import { parseBold } from '@/lib/utils/text/bold';

export function BoldText({ text }: { text: string }) {
    return (
        <>
            {parseBold(text).map((part, i) =>
                part.bold ? <strong key={i}>{part.text}</strong> : part.text
            )}
        </>
    );
}
