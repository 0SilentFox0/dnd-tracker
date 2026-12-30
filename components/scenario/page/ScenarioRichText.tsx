import { Fragment, type ReactNode } from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { CapFrame } from '@/components/scenario/desk/ornaments';
import { CALLOUT_KINDS, MENTION_TYPES } from '@/lib/constants/campaign/scenario';
import { mentionHref } from '@/lib/utils/scenario/mentions/mention-href';
import type {
    CalloutKind,
    MentionType,
    RichDoc,
    RichNode,
} from '@/types/campaign/scenario';

export type ScenarioRichTextLabels = { readAloud: string; secret: string };

type Ctx = {
    campaignId: string;
    labels?: ScenarioRichTextLabels;
    linkMentions: boolean;
    ornate?: boolean;
    secretRun?: boolean;
    missingMediaLabel?: string;
    renderTable?: (rows: ReactNode) => ReactNode;
};

const BLOCK_KINDS: readonly CalloutKind[] = ['hero', 'choice', 'goal'];

const str = (v: unknown) => (typeof v === 'string' ? v : '');

const calloutKind = (v: unknown): CalloutKind =>
    CALLOUT_KINDS.includes(v as CalloutKind) ? (v as CalloutKind) : 'event';

const hasSecret = (node?: RichNode) =>
    !!node?.marks?.some((m) => m.type !== 'bold' && m.type !== 'italic');

function withMarks(node: RichNode, inner: ReactNode, ctx: Ctx): ReactNode {
    return (node.marks ?? []).reduce<ReactNode>((acc, mark) => {
        if (mark.type === 'bold') return <strong>{acc}</strong>;

        if (mark.type === 'italic') return <em>{acc}</em>;

        return (
            <span
                className={ctx.ornate ? 'secret sd-secret' : 'secret'}
                title={ctx.ornate ? ctx.labels?.secret : undefined}
            >
                {ctx.ornate && !ctx.secretRun && <Lock aria-hidden />}
                {acc}
            </span>
        );
    }, inner);
}

function Mention({ node, ctx }: { node: RichNode; ctx: Ctx }) {
    const type = node.attrs?.type as MentionType;

    const label = str(node.attrs?.label);

    const id = str(node.attrs?.id);

    if (ctx.linkMentions && id && MENTION_TYPES.includes(type)) {
        return (
            <Link
                className="mention"
                href={mentionHref(ctx.campaignId, type, id)}
            >
                {label}
            </Link>
        );
    }

    return <span className="mention">{label}</span>;
}

function ImageBlock({ node, ctx }: { node: RichNode; ctx: Ctx }) {
    const src = str(node.attrs?.src);

    const alt = str(node.attrs?.alt);

    const caption = str(node.attrs?.caption);

    if (!src)
        return ctx.missingMediaLabel ? (
            <p className="sb-empty">{ctx.missingMediaLabel}</p>
        ) : null;

    return (
        <figure>
            <OptimizedImage
                src={src}
                alt={alt}
                width={800}
                height={600}
                className="h-auto w-full"
            />
            {caption && <figcaption>{caption}</figcaption>}
        </figure>
    );
}

function children(node: RichNode, ctx: Ctx) {
    const content = node.content ?? [];

    return content.map((child, i) => (
        <Fragment key={i}>
            {renderNode(
                child,
                hasSecret(child) && hasSecret(content[i - 1])
                    ? { ...ctx, secretRun: true }
                    : ctx
            )}
        </Fragment>
    ));
}

function readAloudBody(node: RichNode, ctx: Ctx): ReactNode {
    const [first, ...rest] = node.content ?? [];

    const lead = first?.type === 'paragraph' ? first.content?.[0] : undefined;

    const [letter, ...tail] =
        lead?.type === 'text' && !lead.marks?.length
            ? Array.from(lead.text ?? '')
            : [];

    if (!first || !letter || /\s/.test(letter)) return children(node, ctx);

    const restOfFirst: RichNode[] = [
        ...(tail.length ? [{ ...lead!, text: tail.join('') }] : []),
        ...(first.content ?? []).slice(1),
    ];

    return (
        <>
            <p>
                <span className="sd-cap">
                    <CapFrame />
                    <span>{letter}</span>
                </span>
                {children({ ...first, content: restOfFirst }, ctx)}
            </p>
            {rest.map((child, i) => (
                <Fragment key={i}>{renderNode(child, ctx)}</Fragment>
            ))}
        </>
    );
}

function renderNode(node: RichNode, ctx: Ctx): ReactNode {
    switch (node.type) {
        case 'text':
            return withMarks(node, node.text ?? '', ctx);
        case 'hardBreak':
            return <br />;
        case 'token':
            return withMarks(
                node,
                <span className={node.attrs?.color === 'red' ? 'r' : 'g'} />,
                ctx
            );
        case 'image':
            return <ImageBlock node={node} ctx={ctx} />;
        case 'mention':
            return withMarks(node, <Mention node={node} ctx={ctx} />, ctx);
        case 'paragraph':
            return <p>{children(node, ctx)}</p>;
        case 'heading':
            return <h3>{children(node, ctx)}</h3>;
        case 'say':
            return <p className="say">{children(node, ctx)}</p>;
        case 'readAloud':
            return (
                <div className="read">
                    {ctx.ornate && ctx.labels && (
                        <div className="sd-read-label">
                            <span aria-hidden>◆</span>
                            {ctx.labels.readAloud}
                        </div>
                    )}
                    {ctx.ornate ? readAloudBody(node, ctx) : children(node, ctx)}
                </div>
            );
        case 'callout': {
            const kind = calloutKind(node.attrs?.kind);

            const tag = str(node.attrs?.tag);

            return (
                <div
                    className={
                        ctx.ornate && BLOCK_KINDS.includes(kind)
                            ? `sd-block sd-block-${kind}`
                            : `mark ${kind}`
                    }
                >
                    {tag && <span className="tag">{tag}</span>}
                    {children(node, ctx)}
                </div>
            );
        }

        case 'bulletList':
            return <ul>{children(node, ctx)}</ul>;
        case 'orderedList':
            return (
                <ol start={Number(node.attrs?.start) || undefined}>
                    {children(node, ctx)}
                </ol>
            );
        case 'listItem':
            return <li>{children(node, ctx)}</li>;
        case 'table': {
            const rows = children(node, ctx);

            return ctx.renderTable ? (
                ctx.renderTable(rows)
            ) : (
                <table>
                    <tbody>{rows}</tbody>
                </table>
            );
        }
        case 'tableRow':
            return <tr>{children(node, ctx)}</tr>;
        case 'tableCell':
            return <td>{children(node, ctx)}</td>;
        case 'tableHeader':
            return <th>{children(node, ctx)}</th>;
        default:
            return children(node, ctx);
    }
}

export function ScenarioRichText({
    doc,
    campaignId,
    linkMentions = false,
    ornate = false,
    missingMediaLabel,
    renderTable,
    labels,
}: {
    doc: RichDoc;
    campaignId: string;
    linkMentions?: boolean;
    ornate?: boolean;
    missingMediaLabel?: string;
    renderTable?: (rows: ReactNode) => ReactNode;
    labels?: ScenarioRichTextLabels;
}) {
    return (
        <>
            {children(
                { type: 'doc', content: doc.content },
                {
                    campaignId,
                    linkMentions,
                    ornate,
                    missingMediaLabel,
                    renderTable,
                    labels,
                }
            )}
        </>
    );
}
