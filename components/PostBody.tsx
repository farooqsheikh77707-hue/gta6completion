import Link from "next/link";

import type { Block, Inline } from "@/lib/posts";

/**
 * The body of a guide or a news post, rendered from the parsed Markdown in
 * lib/posts-core.ts.
 *
 * No HTML is ever taken from the file: the parser turns the Markdown into a
 * short list of block and inline types and this renders exactly those. A post
 * cannot add a script, a style or an iframe however it is written.
 *
 * Links inside the site go through next/link. Links out are the post's
 * sources and open in a new tab with `nofollow`, because a citation is not an
 * endorsement and should not pass on the site's standing.
 */

function InlineNodes({ nodes }: { nodes: readonly Inline[] }) {
  return (
    <>
      {nodes.map((node, index) => {
        if (node.type === "text") return node.text;
        if (node.type === "strong") {
          return (
            <strong key={index} className="text-ink">
              <InlineNodes nodes={node.children} />
            </strong>
          );
        }
        if (node.href.startsWith("/")) {
          return (
            <Link key={index} href={node.href}>
              <InlineNodes nodes={node.children} />
            </Link>
          );
        }
        return (
          <a
            key={index}
            href={node.href}
            target="_blank"
            rel="nofollow noopener noreferrer"
          >
            <InlineNodes nodes={node.children} />
          </a>
        );
      })}
    </>
  );
}

function BlockNode({ block }: { block: Block }) {
  switch (block.type) {
    case "h2":
      return (
        <h2 id={block.id} className="mt-10 text-section">
          <InlineNodes nodes={block.content} />
        </h2>
      );
    case "h3":
      return (
        <h3 className="mt-6 font-semibold text-ink">
          <InlineNodes nodes={block.content} />
        </h3>
      );
    case "p":
      return (
        <p className="mt-4 leading-relaxed">
          <InlineNodes nodes={block.content} />
        </p>
      );
    case "note":
      return (
        <p className="mt-6 rounded-card border border-line bg-surface/60 p-4 text-sm leading-relaxed">
          <InlineNodes nodes={block.content} />
        </p>
      );
    case "ul":
      return (
        <ul className="mt-4 list-disc space-y-2 pl-5 leading-relaxed">
          {block.items.map((item, index) => (
            <li key={index}>
              <InlineNodes nodes={item} />
            </li>
          ))}
        </ul>
      );
    case "ol":
      return (
        <ol className="mt-4 list-decimal space-y-2 pl-5 leading-relaxed">
          {block.items.map((item, index) => (
            <li key={index}>
              <InlineNodes nodes={item} />
            </li>
          ))}
        </ol>
      );
    case "table":
      return (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line">
                {block.head.map((cell, index) => (
                  <th key={index} scope="col" className="py-2 pr-3 text-ink">
                    <InlineNodes nodes={cell} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="border-b border-line">
                  {row.map((cell, index) => (
                    <td key={index} className="py-2 pr-3 align-top">
                      <InlineNodes nodes={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

export function PostBody({ blocks }: { blocks: readonly Block[] }) {
  return (
    <div className="prose-links">
      {blocks.map((block, index) => (
        <BlockNode key={index} block={block} />
      ))}
    </div>
  );
}

/**
 * "En esta página": the post's sections, for a reader who came for one of
 * them. Only shown when there are three or more, because a list of two
 * headings is longer than the jump it saves.
 */
export function PostContents({ blocks }: { blocks: readonly Block[] }) {
  const sections = blocks.filter(
    (block): block is Extract<Block, { type: "h2" }> => block.type === "h2",
  );

  if (sections.length < 3) return null;

  return (
    <nav
      aria-label="En esta página"
      className="mt-6 rounded-card border border-line bg-surface/60 p-4"
    >
      <p className="text-xs uppercase tracking-wide text-muted">
        En esta página
      </p>
      <ol className="prose-links mt-2 list-decimal space-y-1 pl-5 text-sm">
        {sections.map((section) => (
          <li key={section.id}>
            <a href={`#${section.id}`}>{section.text}</a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
