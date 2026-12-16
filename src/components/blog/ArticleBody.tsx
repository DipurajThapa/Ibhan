import type { BlogPostSection } from "@/lib/blog/types";
import Link from "next/link";
import type { ReactNode } from "react";

const LINK_PATTERN = /\[([^\]]+)\]\((\/(?![/\\])[^)\s]*|https:\/\/[^)\s]+)\)/g;
const BULLET_PATTERN = /^[•-]\s+/;
const LINK_CLASS =
  "font-medium text-[#3D5266] underline decoration-[#3D5266]/60 underline-offset-4 hover:decoration-[#3D5266]";

/** Turns [words](/page) into a link; everything else stays plain text. */
function withLinks(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(LINK_PATTERN)) {
    const [whole, label, href] = match;
    parts.push(text.slice(cursor, match.index));
    parts.push(
      <Link key={match.index} href={href} className={LINK_CLASS}>
        {label}
      </Link>
    );
    cursor = match.index + whole.length;
  }
  parts.push(text.slice(cursor));
  return parts;
}

/** Groups neighbouring "• item" lines so they become one real list. */
function groupBlocks(paragraphs: string[]): Array<string | string[]> {
  const blocks: Array<string | string[]> = [];
  for (const line of paragraphs.flatMap((text) => text.split(/\n(?=[•-]\s)/))) {
    if (!BULLET_PATTERN.test(line)) {
      blocks.push(line);
      continue;
    }
    const item = line.replace(BULLET_PATTERN, "");
    const previous = blocks.at(-1);
    if (Array.isArray(previous)) previous.push(item);
    else blocks.push([item]);
  }
  return blocks;
}

export function ArticleBody({ sections }: { sections: BlogPostSection[] }) {
  return (
    <div className="measure-prose mx-auto mt-12 space-y-10 text-[17px] leading-[1.75] text-[#1E211D]">
      {sections.map((section, index) => (
        <section key={index} className="space-y-4">
          {section.heading && (
            <h2 className="text-2xl font-semibold leading-snug text-[#262924]">
              {section.heading}
            </h2>
          )}
          {groupBlocks(section.paragraphs).map((block, blockIndex) =>
            Array.isArray(block) ? (
              <ul key={blockIndex} className="list-disc space-y-2 pl-6 marker:text-[#3D5266]">
                {block.map((item) => (
                  <li key={item}>{withLinks(item)}</li>
                ))}
              </ul>
            ) : (
              <p key={blockIndex}>{withLinks(block)}</p>
            )
          )}
        </section>
      ))}
    </div>
  );
}
