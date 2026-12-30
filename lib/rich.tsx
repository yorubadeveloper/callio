import { Fragment, type ReactNode } from "react";

/** Text with parts in their own element: rich(tr("Tap <b>Add</b>."), { b: (t) => <b>{t}</b> }). Keeps a sentence whole for translators. */
export function rich(text: string, parts: Record<string, (inner: string) => ReactNode>): ReactNode {
  return text.split(/(<(\w+)>.*?<\/\2>)/g).map((piece, i) => {
    if (i % 3 === 2) return null; // the tag's name, captured on its own
    const tag = i % 3 === 1 ? piece.match(/^<(\w+)>(.*)<\/\1>$/) : null;
    return <Fragment key={i}>{tag ? (parts[tag[1]]?.(tag[2]) ?? tag[2]) : piece}</Fragment>;
  });
}
