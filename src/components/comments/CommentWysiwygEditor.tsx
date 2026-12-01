import React, { useEffect, useRef, useState } from 'react';
import { Bold, Italic, List } from 'lucide-react';

const ALLOWED_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'UL', 'OL', 'LI', 'BR', 'P', 'DIV', 'SPAN']);

/** Strip disallowed tags while keeping allowed formatting. */
export function sanitizeCommentHtml(html: string): string {
  if (!html) return '';
  const template = document.createElement('template');
  template.innerHTML = html;
  const walk = (node: Node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        if (!ALLOWED_TAGS.has(el.tagName)) {
          while (el.firstChild) node.insertBefore(el.firstChild, el);
          node.removeChild(el);
          continue;
        }
        // Drop event handlers / styles that could be unsafe
        Array.from(el.attributes).forEach((attr) => {
          if (attr.name.startsWith('on') || attr.name === 'style' || attr.name === 'href') {
            el.removeAttribute(attr.name);
          }
        });
        walk(el);
      }
    }
  };
  walk(template.content);
  return template.innerHTML;
}

export function htmlToPlainText(html: string): string {
  if (!html) return '';
  const div = document.createElement('div');
  div.innerHTML = html;
  return (div.textContent || '').replace(/\u00a0/g, ' ').trim();
}

export function isEmptyRichText(html: string): boolean {
  return htmlToPlainText(html).length === 0;
}

interface Props {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  onPlainTextChange?: (plain: string, caretOffset: number) => void;
  editorRef?: React.MutableRefObject<HTMLDivElement | null>;
}

/**
 * Lightweight WYSIWYG comment editor (contentEditable).
 * Bold / Italic / Lists apply visual formatting — no markdown symbols shown.
 */
export const CommentWysiwygEditor: React.FC<Props> = ({
  value,
  onChange,
  placeholder = 'Write a comment...',
  onSubmit,
  onPlainTextChange,
  editorRef: externalRef,
}) => {
  const localRef = useRef<HTMLDivElement | null>(null);
  const editorRef = externalRef || localRef;
  const [active, setActive] = useState({ bold: false, italic: false, list: false });
  const skipSync = useRef(false);

  useEffect(() => {
    const el = editorRef.current;
    if (!el || skipSync.current) {
      skipSync.current = false;
      return;
    }
    if (el.innerHTML !== value) {
      el.innerHTML = value || '';
    }
  }, [value, editorRef]);

  const syncFromEditor = () => {
    const el = editorRef.current;
    if (!el) return;
    skipSync.current = true;
    const html = sanitizeCommentHtml(el.innerHTML);
    onChange(html === '<br>' ? '' : html);

    const sel = window.getSelection();
    let caret = 0;
    if (sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0).cloneRange();
      range.selectNodeContents(el);
      range.setEnd(sel.anchorNode!, sel.anchorOffset);
      caret = range.toString().length;
    }
    onPlainTextChange?.(htmlToPlainText(el.innerHTML) === '' ? '' : (el.textContent || ''), caret);
    refreshActive();
  };

  const refreshActive = () => {
    try {
      setActive({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        list: document.queryCommandState('insertUnorderedList'),
      });
    } catch {
      /* ignore */
    }
  };

  const runCommand = (command: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false);
    syncFromEditor();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      onSubmit?.();
      return;
    }
    // Inside lists, Enter continues the list (browser default).
    // Outside lists, plain Enter still inserts a line break (do not auto-submit).
    if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'B')) {
      e.preventDefault();
      runCommand('bold');
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 'i' || e.key === 'I')) {
      e.preventDefault();
      runCommand('italic');
    }
  };

  const empty = isEmptyRichText(value);
  const toolBtn = (activeState: boolean): React.CSSProperties => ({
    color: activeState ? '#10B981' : '#64748B',
    padding: 4,
    background: activeState ? 'rgba(16,185,129,0.12)' : 'none',
    border: 'none',
    borderRadius: 4,
    cursor: 'pointer',
    display: 'flex',
  });

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        alignItems: 'flex-start',
        border: '1px solid #E2E8F0',
        borderRadius: 6,
        background: '#fff',
        padding: '6px 8px',
        minHeight: 42,
        gap: 4,
      }}
    >
      <div style={{ flex: 1, position: 'relative', minWidth: 0 }}>
        {empty && (
          <div
            style={{
              position: 'absolute',
              left: 8,
              top: 4,
              color: '#94A3B8',
              fontSize: 14,
              pointerEvents: 'none',
              lineHeight: '24px',
            }}
          >
            {placeholder}
          </div>
        )}
        <div
          ref={(node) => {
            editorRef.current = node;
            if (externalRef) externalRef.current = node;
          }}
          contentEditable
          role="textbox"
          aria-multiline
          aria-label={placeholder}
          suppressContentEditableWarning
          onInput={syncFromEditor}
          onKeyUp={refreshActive}
          onMouseUp={refreshActive}
          onKeyDown={handleKeyDown}
          onBlur={syncFromEditor}
          style={{
            minHeight: 24,
            maxHeight: 160,
            overflowY: 'auto',
            outline: 'none',
            fontSize: 14,
            color: '#334155',
            lineHeight: '24px',
            padding: '0 8px',
            fontFamily: 'inherit',
            wordBreak: 'break-word',
          }}
          className="comment-wysiwyg-editor"
        />
      </div>
      <div style={{ display: 'flex', gap: 2, alignItems: 'center', flexShrink: 0, paddingTop: 2 }}>
        <button type="button" style={toolBtn(active.bold)} title="Bold" onMouseDown={(e) => e.preventDefault()} onClick={() => runCommand('bold')}>
          <Bold size={16} />
        </button>
        <button type="button" style={toolBtn(active.italic)} title="Italic" onMouseDown={(e) => e.preventDefault()} onClick={() => runCommand('italic')}>
          <Italic size={16} />
        </button>
        <button type="button" style={toolBtn(active.list)} title="Bullet list" onMouseDown={(e) => e.preventDefault()} onClick={() => runCommand('insertUnorderedList')}>
          <List size={16} />
        </button>
      </div>
      <style>{`
        .comment-wysiwyg-editor ul {
          margin: 4px 0;
          padding-left: 1.25rem;
          list-style: disc;
        }
        .comment-wysiwyg-editor ol {
          margin: 4px 0;
          padding-left: 1.25rem;
          list-style: decimal;
        }
        .comment-wysiwyg-editor li { margin: 2px 0; }
        .comment-wysiwyg-editor b, .comment-wysiwyg-editor strong { font-weight: 700; }
        .comment-wysiwyg-editor i, .comment-wysiwyg-editor em { font-style: italic; }
      `}</style>
    </div>
  );
};
