import * as React from "react";
import { api, cn, timeAgo } from "../sdk";
import type {
  PaginatedSessions,
  SessionInfo,
  SessionMessage,
  SessionSearchResult,
} from "../sdk";
import {
  ConfirmDialog,
  DetailView,
  NeuList,
  Pagination,
  SectionShell,
  StatusBanner,
} from "../primitives";

const PAGE_SIZE = 20;

function fmtTokens(n: number): string {
  if (!n) return "0";
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  return String(n);
}

function formatTs(ts: number | null | undefined): string {
  if (!ts) return "—";
  const ms = ts > 1e12 ? ts : ts * 1000;
  try {
    return new Date(ms).toLocaleString();
  } catch {
    return String(ts);
  }
}

function formatRelative(ts: number | null | undefined): string {
  if (!ts) return "";
  const secs = ts > 1e12 ? Math.floor(ts / 1000) : ts;
  try {
    return timeAgo(secs);
  } catch {
    return formatTs(ts);
  }
}

interface SessionListState {
  loading: boolean;
  error: string | null;
  data: PaginatedSessions | null;
  searchResults: SessionSearchResult[] | null;
  searchQuery: string;
  modelFilter: string;
  startDate: string;
  endDate: string;
  offset: number;
}

function matchesFilter(
  s: SessionInfo,
  modelFilter: string,
  startMs: number | null,
  endMs: number | null,
): boolean {
  if (modelFilter && s.model !== modelFilter) return false;
  if (startMs !== null || endMs !== null) {
    const tsMs = s.started_at > 1e12 ? s.started_at : s.started_at * 1000;
    if (startMs !== null && tsMs < startMs) return false;
    if (endMs !== null && tsMs > endMs) return false;
  }
  return true;
}

export function SessionsSection() {
  const [state, setState] = React.useState<SessionListState>({
    loading: true,
    error: null,
    data: null,
    searchResults: null,
    searchQuery: "",
    modelFilter: "",
    startDate: "",
    endDate: "",
    offset: 0,
  });
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = React.useState<SessionInfo | null>(null);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  const fetchPage = React.useCallback(
    async (offset: number) => {
      setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const data = await api.getSessions(PAGE_SIZE, offset);
        setState((s) => ({ ...s, loading: false, data, offset }));
      } catch (err) {
        setState((s) => ({
          ...s,
          loading: false,
          error: err instanceof Error ? err.message : String(err),
        }));
      }
    },
    [],
  );

  React.useEffect(() => {
    fetchPage(0);
  }, [fetchPage]);

  async function runSearch(q: string) {
    if (!q.trim()) {
      setState((s) => ({ ...s, searchResults: null, searchQuery: q }));
      return;
    }
    setState((s) => ({ ...s, searchQuery: q, loading: true, error: null }));
    try {
      const res = await api.searchSessions(q.trim());
      setState((s) => ({ ...s, loading: false, searchResults: res.results }));
    } catch (err) {
      setState((s) => ({
        ...s,
        loading: false,
        error: err instanceof Error ? err.message : String(err),
      }));
    }
  }

  async function doDelete(id: string) {
    setDeleteError(null);
    try {
      await api.deleteSession(id);
      setConfirmDelete(null);
      if (selectedId === id) setSelectedId(null);
      // Refetch list (simpler than optimistic remove + total recalculation).
      await fetchPage(state.offset);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : String(err));
    }
  }

  // If a session is selected, render detail view.
  if (selectedId) {
    return (
      <SessionDetailView
        id={selectedId}
        onBack={() => setSelectedId(null)}
        onDelete={(s) => setConfirmDelete(s)}
        deletePending={confirmDelete?.id === selectedId}
      >
        <ConfirmDialog
          open={!!confirmDelete}
          title="Delete session?"
          body={
            <div>
              <p style={{ margin: 0 }}>
                This will permanently remove session{" "}
                <code>{confirmDelete?.id?.slice(0, 12)}…</code> from Hermes.
              </p>
              {deleteError ? (
                <p style={{ color: "#b00020", marginTop: 8 }}>{deleteError}</p>
              ) : null}
            </div>
          }
          confirmLabel="Delete"
          destructive
          onCancel={() => {
            setConfirmDelete(null);
            setDeleteError(null);
          }}
          onConfirm={() => confirmDelete && doDelete(confirmDelete.id)}
        />
      </SessionDetailView>
    );
  }

  const sessionsRaw = state.searchResults
    ? []
    : state.data?.sessions ?? [];
  const knownModels = Array.from(
    new Set((state.data?.sessions ?? []).map((s) => s.model).filter(Boolean) as string[]),
  ).sort();

  const startMs = state.startDate ? Date.parse(state.startDate) : null;
  const endMs = state.endDate ? Date.parse(state.endDate) + 24 * 60 * 60 * 1000 - 1 : null;
  const filtered = sessionsRaw.filter((s) => matchesFilter(s, state.modelFilter, startMs, endMs));

  return (
    <SectionShell
      title="Sessions"
      subtitle={
        state.data
          ? `${state.data.total.toLocaleString()} total`
          : state.loading
            ? "Loading…"
            : undefined
      }
      actions={
        <>
          <input
            type="search"
            className="hd-input"
            placeholder="Search messages (FTS5)…"
            value={state.searchQuery}
            onChange={(e) => setState((s) => ({ ...s, searchQuery: e.target.value }))}
            onKeyDown={(e) => {
              if (e.key === "Enter") runSearch(state.searchQuery);
            }}
          />
          <button type="button" className="hd-btn" onClick={() => runSearch(state.searchQuery)}>
            Search
          </button>
          {state.searchResults ? (
            <button
              type="button"
              className="hd-btn"
              onClick={() => {
                setState((s) => ({ ...s, searchResults: null, searchQuery: "" }));
                fetchPage(0);
              }}
            >
              Clear search
            </button>
          ) : null}
          <select
            className="hd-select"
            style={{ maxWidth: 200 }}
            value={state.modelFilter}
            onChange={(e) => setState((s) => ({ ...s, modelFilter: e.target.value }))}
            aria-label="Model filter"
          >
            <option value="">All models</option>
            {knownModels.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <input
            type="date"
            className="hd-input"
            style={{ maxWidth: 160 }}
            value={state.startDate}
            onChange={(e) => setState((s) => ({ ...s, startDate: e.target.value }))}
            aria-label="Start date"
          />
          <input
            type="date"
            className="hd-input"
            style={{ maxWidth: 160 }}
            value={state.endDate}
            onChange={(e) => setState((s) => ({ ...s, endDate: e.target.value }))}
            aria-label="End date"
          />
          <button type="button" className="hd-btn" onClick={() => fetchPage(0)}>
            Refresh
          </button>
        </>
      }
    >
      {state.error ? <StatusBanner tone="error">{state.error}</StatusBanner> : null}
      {state.loading ? <div className="hd-loading">Loading sessions…</div> : null}

      {!state.loading && state.searchResults ? (
        <>
          <NeuList
            items={state.searchResults.map((r) => ({
              id: r.session_id,
              title: (
                <span dangerouslySetInnerHTML={{ __html: sanitizeSnippet(r.snippet || "") }} />
              ),
              meta: (
                <>
                  <span className="hd-badge" data-tone="accent">
                    {r.role ?? "match"}
                  </span>
                  {r.model ? <span className="hd-badge">{r.model}</span> : null}
                  {r.source ? <span className="hd-badge" data-tone="muted">{r.source}</span> : null}
                  <span>{formatRelative(r.session_started ?? 0)}</span>
                </>
              ),
              onClick: () => setSelectedId(r.session_id),
            }))}
            empty="No matches."
          />
        </>
      ) : null}

      {!state.loading && !state.searchResults ? (
        <>
          <NeuList
            items={filtered.map((s) => ({
              id: s.id,
              title: s.title || `Session ${s.id.slice(0, 8)}`,
              meta: (
                <>
                  <span className="hd-badge" data-tone="accent2">
                    {s.model ?? "unknown"}
                  </span>
                  {s.source ? <span className="hd-badge" data-tone="muted">{s.source}</span> : null}
                  <span>{s.message_count} msgs</span>
                  <span>
                    {fmtTokens(s.input_tokens)}↓/{fmtTokens(s.output_tokens)}↑
                  </span>
                  <span>{formatRelative(s.started_at)}</span>
                  {s.is_active ? (
                    <span className="hd-badge" data-tone="accent3">
                      ACTIVE
                    </span>
                  ) : null}
                </>
              ),
              body: s.preview ? (
                <span style={{ color: "var(--neu-muted)" }}>
                  {s.preview.length > 180 ? s.preview.slice(0, 180) + "…" : s.preview}
                </span>
              ) : null,
              action: (
                <button
                  type="button"
                  className="hd-btn"
                  data-variant="destructive"
                  onClick={() => setConfirmDelete(s)}
                  title="Delete session"
                >
                  🗑
                </button>
              ),
              onClick: () => setSelectedId(s.id),
            }))}
            empty={
              state.modelFilter || state.startDate || state.endDate
                ? "No sessions match the current filters."
                : "No sessions yet."
            }
          />
          {state.data ? (
            <Pagination
              offset={state.offset}
              limit={PAGE_SIZE}
              total={state.data.total}
              onChange={fetchPage}
            />
          ) : null}
        </>
      ) : null}

      <ConfirmDialog
        open={!!confirmDelete && !selectedId}
        title="Delete session?"
        body={
          <div>
            <p style={{ margin: 0 }}>
              Permanently delete{" "}
              <strong>{confirmDelete?.title || confirmDelete?.id.slice(0, 12)}</strong>?
              This cannot be undone.
            </p>
            {deleteError ? (
              <p style={{ color: "#b00020", marginTop: 8 }}>{deleteError}</p>
            ) : null}
          </div>
        }
        confirmLabel="Delete"
        destructive
        onCancel={() => {
          setConfirmDelete(null);
          setDeleteError(null);
        }}
        onConfirm={() => confirmDelete && doDelete(confirmDelete.id)}
      />
    </SectionShell>
  );
}

// Server returns FTS5 snippets with literal <mark>…</mark> tags — accept those
// and strip any other HTML.
function sanitizeSnippet(s: string): string {
  const escaped = s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return escaped.replace(/&lt;mark&gt;/g, "<mark>").replace(/&lt;\/mark&gt;/g, "</mark>");
}

// ============================================================
// Session detail view
// ============================================================

function SessionDetailView({
  id,
  onBack,
  onDelete,
  deletePending,
  children,
}: {
  id: string;
  onBack: () => void;
  onDelete: (s: SessionInfo) => void;
  deletePending: boolean;
  children?: React.ReactNode;
}) {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [messages, setMessages] = React.useState<SessionMessage[]>([]);
  const [sessionInfo, setSessionInfo] = React.useState<SessionInfo | null>(null);
  const [showReasoning, setShowReasoning] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [msgs, list] = await Promise.all([
          api.getSessionMessages(id),
          // Pull a single page to fish up metadata for this session.
          api.getSessions(200, 0).catch(() => null),
        ]);
        if (cancelled) return;
        setMessages(msgs.messages);
        const info = list?.sessions.find((s) => s.id === id) ?? null;
        setSessionInfo(info);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const titleText =
    sessionInfo?.title || `Session ${id.slice(0, 12)}…`;

  return (
    <DetailView
      title={titleText}
      onBack={onBack}
      meta={
        sessionInfo ? (
          <>
            <span className="hd-badge" data-tone="accent2">
              {sessionInfo.model ?? "unknown"}
            </span>
            {sessionInfo.source ? (
              <span className="hd-badge" data-tone="muted">
                {sessionInfo.source}
              </span>
            ) : null}
            <span>{sessionInfo.message_count} msgs</span>
            <span>{formatTs(sessionInfo.started_at)}</span>
            <span>
              {fmtTokens(sessionInfo.input_tokens)}↓ / {fmtTokens(sessionInfo.output_tokens)}↑
            </span>
          </>
        ) : null
      }
      actions={
        <>
          <label
            className="hd-btn"
            style={{ cursor: "pointer" }}
            onClick={(e) => e.currentTarget.blur()}
          >
            <input
              type="checkbox"
              checked={showReasoning}
              onChange={(e) => setShowReasoning(e.target.checked)}
              style={{ marginRight: 6 }}
            />
            Reasoning
          </label>
          {sessionInfo ? (
            <button
              type="button"
              className="hd-btn"
              data-variant="destructive"
              disabled={deletePending}
              onClick={() => onDelete(sessionInfo)}
            >
              Delete
            </button>
          ) : null}
        </>
      }
    >
      {error ? <StatusBanner tone="error">{error}</StatusBanner> : null}
      {loading ? <div className="hd-loading">Loading transcript…</div> : null}

      {!loading && !error ? (
        messages.length === 0 ? (
          <div className="hd-empty">No messages recorded.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {messages.map((m, idx) => (
              <MessageCard key={idx} msg={m} showReasoning={showReasoning} />
            ))}
          </div>
        )
      ) : null}

      {children}
    </DetailView>
  );
}

function MessageCard({
  msg,
  showReasoning,
}: {
  msg: SessionMessage;
  showReasoning: boolean;
}) {
  const role = msg.role || "assistant";
  const isTool = role === "tool";
  const preview = isTool && msg.content
    ? msg.content.slice(0, 80).replace(/\s+/g, " ")
    : "";

  const head = (
    <div className="hd-msg-head">
      <span>
        {role}
        {msg.tool_name ? `::${msg.tool_name}` : ""}
      </span>
      <span>{msg.timestamp ? formatRelative(msg.timestamp) : ""}</span>
    </div>
  );

  const body = (
    <>
      {msg.content ? <div className="hd-msg-content">{msg.content}</div> : null}
      {msg.tool_calls && msg.tool_calls.length > 0 ? (
        <div className="hd-msg-toolcalls">
          {msg.tool_calls.map((tc, i) => (
            <details key={tc.id || i} className="hd-toolcall">
              <summary>
                → {tc.function?.name ?? "tool"} ({tc.id?.slice(0, 8) ?? "?"})
              </summary>
              <pre>{prettyJson(tc.function?.arguments)}</pre>
            </details>
          ))}
        </div>
      ) : null}
      {showReasoning && (msg as any).reasoning ? (
        <details className="hd-reasoning" open>
          <summary>Reasoning</summary>
          <div className="hd-reasoning-content">{(msg as any).reasoning}</div>
        </details>
      ) : null}
    </>
  );

  if (isTool) {
    const size = msg.content ? msg.content.length : 0;
    return (
      <details className="hd-msg" data-role={role}>
        <summary className="hd-msg-summary">
          <span style={{ fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", fontSize: "0.75rem" }}>
            tool{msg.tool_name ? `::${msg.tool_name}` : ""}
          </span>
          {preview ? (
            <span style={{ color: "var(--neu-muted)", fontSize: "0.8rem", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {preview}
              {msg.content && msg.content.length > 80 ? "…" : ""}
            </span>
          ) : null}
          <span style={{ fontSize: "0.7rem", color: "var(--neu-muted)" }}>
            {size ? `${size.toLocaleString()} chars` : ""}
            {msg.timestamp ? ` · ${formatRelative(msg.timestamp)}` : ""}
          </span>
        </summary>
        <div style={{ marginTop: "0.5rem" }}>{body}</div>
      </details>
    );
  }

  return (
    <div className="hd-msg" data-role={role}>
      {head}
      {body}
    </div>
  );
}

function prettyJson(s: string | undefined): string {
  if (!s) return "";
  try {
    return JSON.stringify(JSON.parse(s), null, 2);
  } catch {
    return s;
  }
}
