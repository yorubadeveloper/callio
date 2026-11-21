"use client";

import ReactMarkdown, { type Components } from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

// An agent's chat reply, written in light markdown. Raw HTML is never rendered (no rehype-raw), unsafe link
// protocols are dropped by react-markdown's default urlTransform, and images are left out so a reply can't load
// anything. Styled for the agent's bubble: dark text on its light face tile in both themes.

/** An element with the bubble's styling. Drops react-markdown's `node` prop so it never reaches the DOM. */
function styled(Tag: React.ElementType, base: string) {
  return function Styled({ node, className, ...props }: React.HTMLAttributes<HTMLElement> & { node?: unknown }) {
    void node;
    return <Tag className={cn(base, className)} {...props} />;
  };
}

const heading = "font-display leading-tight font-medium tracking-[-0.02em]";

const COMPONENTS: Components = {
  a: function Anchor({ node, href, children, ...props }) {
    void node;
    return (
      <a
        {...props}
        href={href}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="font-medium underline decoration-[#161514]/35 underline-offset-2 transition-colors hover:decoration-[#161514]"
      >
        {children}
      </a>
    );
  },
  strong: styled("strong", "font-semibold"),
  em: styled("em", "italic"),
  del: styled("del", "opacity-70"),
  // Headings stay small: a chat bubble, not a document.
  h1: styled("h3", `${heading} text-[1.2em]`),
  h2: styled("h3", `${heading} text-[1.12em]`),
  h3: styled("h3", `${heading} text-[1.05em]`),
  h4: styled("h4", "font-semibold"),
  h5: styled("h4", "font-semibold"),
  h6: styled("h4", "font-semibold"),
  ul: styled("ul", "list-disc space-y-1 pl-5 marker:text-[#161514]/45"),
  ol: styled("ol", "list-decimal space-y-1 pl-5 marker:text-[#161514]/55"),
  li: styled("li", "pl-0.5 [&>ol]:mt-1 [&>ul]:mt-1"),
  blockquote: styled("blockquote", "border-l-[3px] border-[#161514]/20 pl-3 text-[#161514]/75"),
  hr: styled("hr", "border-[#161514]/15"),
  pre: styled(
    "pre",
    "overflow-x-auto rounded-xl bg-[#161514]/[0.07] px-3.5 py-3 font-mono text-[13.5px] leading-relaxed [&>code]:bg-transparent [&>code]:p-0 [&>code]:text-[1em]",
  ),
  code: styled("code", "rounded-md bg-[#161514]/[0.08] px-1.5 py-0.5 font-mono text-[0.86em]"),
  table: function Table({ node, ...props }) {
    void node;
    return (
      <div className="-mx-1 overflow-x-auto">
        <table className="w-full border-collapse text-left text-[14.5px]" {...props} />
      </div>
    );
  },
  th: styled("th", "border-b border-[#161514]/20 px-2 py-1.5 font-semibold"),
  td: styled("td", "border-b border-[#161514]/10 px-2 py-1.5 align-top"),
  input: function Checkbox({ node, ...props }) {
    void node;
    return <input {...props} disabled className="mr-1.5 translate-y-px accent-[#161514]" />;
  },
};

export function Markdown({ text, className }: { text: string; className?: string }) {
  return (
    <div className={cn("space-y-2.5 [&_li>p]:my-0", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        components={COMPONENTS}
        skipHtml
        disallowedElements={["img"]}
        unwrapDisallowed
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
