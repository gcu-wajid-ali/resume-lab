import { useLayoutEffect, useRef, useState, type FocusEvent, type MouseEvent } from "react";
import { sanitizeRichText, toEditorHtml } from "@resume-lab/shared";

type Props = {
  value: string;
  editable?: boolean;
  lists?: boolean;
  className?: string;
  selected?: boolean;
  placeholder?: string;
  onChange?: (value: string) => void;
  onFocus?: (plainHint: string) => void;
};

function currentHtml(el: HTMLElement): string {
  return sanitizeRichText(el.innerHTML);
}

export function RichTextEditor({
  value,
  editable,
  lists = true,
  className,
  selected,
  placeholder,
  onChange,
  onFocus,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(false);
  const html = toEditorHtml(value);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || document.activeElement === el) return;
    if (el.innerHTML !== html) el.innerHTML = html;
  }, [html, editable]);

  const classes = [
    "rich-text",
    className,
    editable ? "editable" : "",
    selected ? "editable-selected" : "",
    focused ? "rich-text-focused" : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (!editable) {
    return (
      <div
        className={classes}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  function run(command: string) {
    const el = ref.current;
    if (!el) return;
    el.focus();
    document.execCommand(command, false);
    onChange?.(currentHtml(el));
  }

  function keepSelection(e: MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
  }

  return (
    <div className={`rich-text-wrap${focused ? " is-focused" : ""}`}>
      {focused ? (
        <div className="rich-toolbar no-print" role="toolbar" aria-label="Text formatting">
          <button type="button" className="btn btn-ghost btn-sm" onMouseDown={keepSelection} onClick={() => run("bold")}>
            Bold
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onMouseDown={keepSelection} onClick={() => run("italic")}>
            Italic
          </button>
          {lists ? (
            <>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onMouseDown={keepSelection}
                onClick={() => run("insertUnorderedList")}
              >
                List
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onMouseDown={keepSelection}
                onClick={() => run("insertOrderedList")}
              >
                Numbers
              </button>
            </>
          ) : null}
        </div>
      ) : null}
      <div
        ref={ref}
        className={classes}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        data-placeholder={placeholder}
        onFocus={() => {
          setFocused(true);
          onFocus?.(ref.current?.innerText ?? value);
        }}
        onClick={() => onFocus?.(ref.current?.innerText ?? value)}
        onInput={(e) => onChange?.(currentHtml(e.currentTarget))}
        onBlur={(e: FocusEvent<HTMLDivElement>) => {
          const next = e.relatedTarget as HTMLElement | null;
          if (next?.closest(".rich-toolbar")) return;
          setFocused(false);
          onChange?.(currentHtml(e.currentTarget));
        }}
      />
    </div>
  );
}
