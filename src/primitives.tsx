import * as React from "react";
import { cn } from "./sdk";

// === ConfirmDialog ===
export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog(props: ConfirmDialogProps) {
  const dialogRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!props.open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") props.onCancel();
    }
    document.addEventListener("keydown", onKey);
    const t = window.setTimeout(() => dialogRef.current?.focus(), 0);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.clearTimeout(t);
    };
  }, [props.open, props.onCancel]);

  if (!props.open) return null;

  return (
    <div
      className="hd-dialog-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) props.onCancel();
      }}
    >
      <div
        ref={dialogRef}
        className="hd-dialog"
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
      >
        <h3 className="hd-dialog-title">{props.title}</h3>
        <div className="hd-dialog-body">{props.body}</div>
        <div className="hd-dialog-actions">
          <button type="button" className="hd-btn" onClick={props.onCancel}>
            {props.cancelLabel ?? "Cancel"}
          </button>
          <button
            type="button"
            className="hd-btn"
            data-variant={props.destructive ? "destructive" : "primary"}
            onClick={props.onConfirm}
          >
            {props.confirmLabel ?? "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}

// === NumberCard ===
export interface NumberCardProps {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  variant?: "default" | "accent" | "accent2" | "accent3" | "accent4";
}

export function NumberCard({ label, value, sub, variant = "default" }: NumberCardProps) {
  return (
    <div className="hd-numcard" data-variant={variant}>
      <div className="hd-numcard-label">{label}</div>
      <div className="hd-numcard-value">{value}</div>
      {sub ? <div className="hd-numcard-sub">{sub}</div> : null}
    </div>
  );
}

// === SectionShell ===
export interface SectionShellProps {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function SectionShell({ title, subtitle, actions, children }: SectionShellProps) {
  return (
    <div className="hd-section">
      <div className="hd-section-header">
        <div>
          <h2 className="hd-section-title">{title}</h2>
          {subtitle ? <p className="hd-section-subtitle">{subtitle}</p> : null}
        </div>
        {actions ? <div className="hd-toolbar">{actions}</div> : null}
      </div>
      {children}
    </div>
  );
}

// === DetailView ===
export interface DetailViewProps {
  title: React.ReactNode;
  onBack: () => void;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function DetailView({ title, onBack, meta, actions, children }: DetailViewProps) {
  return (
    <div className="hd-detail">
      <div className="hd-detail-header">
        <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0, flex: 1 }}>
          <button type="button" className="hd-btn" onClick={onBack} style={{ alignSelf: "flex-start" }}>
            ← Back
          </button>
          <h2 className="hd-detail-title">{title}</h2>
          {meta ? <div className="hd-list-row-meta">{meta}</div> : null}
        </div>
        {actions ? <div className="hd-toolbar">{actions}</div> : null}
      </div>
      {children}
    </div>
  );
}

// === NeuList ===
export interface NeuListItem {
  id: string;
  title: React.ReactNode;
  meta?: React.ReactNode;
  body?: React.ReactNode;
  action?: React.ReactNode;
  onClick?: () => void;
}

export function NeuList({ items, empty }: { items: NeuListItem[]; empty?: React.ReactNode }) {
  if (items.length === 0) {
    return <div className="hd-empty">{empty ?? "No items."}</div>;
  }
  return (
    <div className="hd-list">
      {items.map((item) => (
        <div
          key={item.id}
          className="hd-card"
          data-interactive={item.onClick ? "true" : undefined}
          onClick={item.onClick}
        >
          <div className="hd-list-row">
            <div className="hd-list-row-main">
              <div className="hd-list-row-title">{item.title}</div>
              {item.meta ? <div className="hd-list-row-meta">{item.meta}</div> : null}
              {item.body ? <div style={{ fontSize: "0.85rem" }}>{item.body}</div> : null}
            </div>
            {item.action ? (
              <div
                onClick={(e) => e.stopPropagation()}
                style={{ display: "flex", alignItems: "center", gap: 8 }}
              >
                {item.action}
              </div>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

// === Pagination ===
export function Pagination({
  offset,
  limit,
  total,
  onChange,
}: {
  offset: number;
  limit: number;
  total: number;
  onChange: (offset: number) => void;
}) {
  const start = total === 0 ? 0 : offset + 1;
  const end = Math.min(offset + limit, total);
  const canPrev = offset > 0;
  const canNext = offset + limit < total;
  return (
    <div className="hd-pagination">
      <div>
        {start}–{end} of {total}
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button
          type="button"
          className="hd-btn"
          disabled={!canPrev}
          onClick={() => onChange(Math.max(0, offset - limit))}
        >
          ← Prev
        </button>
        <button
          type="button"
          className="hd-btn"
          disabled={!canNext}
          onClick={() => onChange(offset + limit)}
        >
          Next →
        </button>
      </div>
    </div>
  );
}

// === StatusBanner ===
export function StatusBanner({
  tone,
  children,
}: {
  tone: "error" | "success" | "warning";
  children: React.ReactNode;
}) {
  return (
    <div className="hd-status-banner" data-tone={tone}>
      {children}
    </div>
  );
}

// === MarkdownView — minimal, dependency-free ===
export function MarkdownView({ source }: { source: string }) {
  const html = React.useMemo(() => renderMarkdown(source), [source]);
  return (
    <div
      className={cn("hd-md")}
      // Minimal markdown — source is from trusted local files (SKILL.md, MEMORY.md).
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderInline(s: string): string {
  // Code spans first (to shield from other transforms).
  s = s.replace(/`([^`]+)`/g, (_, code) => `<code>${escapeHtml(code)}</code>`);
  // Bold
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/__([^_]+)__/g, "<strong>$1</strong>");
  // Italic
  s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  s = s.replace(/_([^_]+)_/g, "<em>$1</em>");
  // Links
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, text, url) => {
    const safeUrl = String(url).startsWith("http") || String(url).startsWith("#") || String(url).startsWith("/") ? url : "#";
    return `<a href="${escapeHtml(String(safeUrl))}" rel="noopener noreferrer">${text}</a>`;
  });
  return s;
}

function renderMarkdown(src: string): string {
  const lines = src.split(/\r?\n/);
  const out: string[] = [];
  let inCode = false;
  let codeBuf: string[] = [];
  let inList = false;
  let listType: "ul" | "ol" | null = null;
  let paragraph: string[] = [];

  function flushParagraph() {
    if (paragraph.length) {
      out.push("<p>" + renderInline(escapeHtml(paragraph.join(" "))) + "</p>");
      paragraph = [];
    }
  }
  function closeList() {
    if (inList && listType) {
      out.push(`</${listType}>`);
      inList = false;
      listType = null;
    }
  }

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "");
    if (/^```/.test(line)) {
      flushParagraph();
      closeList();
      if (!inCode) {
        inCode = true;
        codeBuf = [];
      } else {
        out.push("<pre><code>" + escapeHtml(codeBuf.join("\n")) + "</code></pre>");
        inCode = false;
      }
      continue;
    }
    if (inCode) {
      codeBuf.push(raw);
      continue;
    }
    if (!line.trim()) {
      flushParagraph();
      closeList();
      continue;
    }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      flushParagraph();
      closeList();
      const level = Math.min(h[1].length, 6);
      out.push(`<h${level}>${renderInline(escapeHtml(h[2]))}</h${level}>`);
      continue;
    }
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      flushParagraph();
      closeList();
      out.push("<hr />");
      continue;
    }
    const li = line.match(/^(\s*)([-*+]|\d+\.)\s+(.*)$/);
    if (li) {
      flushParagraph();
      const type: "ul" | "ol" = /\d+\./.test(li[2]) ? "ol" : "ul";
      if (!inList || listType !== type) {
        closeList();
        out.push(`<${type}>`);
        inList = true;
        listType = type;
      }
      out.push(`<li>${renderInline(escapeHtml(li[3]))}</li>`);
      continue;
    }
    if (/^>\s?/.test(line)) {
      flushParagraph();
      closeList();
      out.push(`<blockquote>${renderInline(escapeHtml(line.replace(/^>\s?/, "")))}</blockquote>`);
      continue;
    }
    paragraph.push(line);
  }
  if (inCode) {
    out.push("<pre><code>" + escapeHtml(codeBuf.join("\n")) + "</code></pre>");
  }
  flushParagraph();
  closeList();
  return out.join("\n");
}
