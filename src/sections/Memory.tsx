import * as React from "react";
import { fetchJSON, PLUGIN_API } from "../sdk";
import { ConfirmDialog, SectionShell, StatusBanner } from "../primitives";

interface MemoryResponse {
  memory: string;
  user: string;
  memory_locked: boolean;
  user_locked: boolean;
  memory_path: string;
  user_path: string;
}

type MemoryKey = "memory" | "user";

export function MemorySection() {
  const [data, setData] = React.useState<MemoryResponse | null>(null);
  const [drafts, setDrafts] = React.useState<{ memory: string; user: string }>({
    memory: "",
    user: "",
  });
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<
    { tone: "success" | "warning" | "error"; message: string } | null
  >(null);
  const [confirmDelete, setConfirmDelete] = React.useState<MemoryKey | null>(null);
  const [savingKey, setSavingKey] = React.useState<MemoryKey | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchJSON<MemoryResponse>(`${PLUGIN_API}/memory`);
      setData(res);
      setDrafts({ memory: res.memory, user: res.user });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function save(key: MemoryKey) {
    setSavingKey(key);
    setStatus(null);
    try {
      await fetchJSON<{ ok: boolean }>(`${PLUGIN_API}/memory/${key}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: drafts[key] }),
      });
      setStatus({ tone: "success", message: `${labelFor(key)} saved (.bak created).` });
      // Refetch to pick up lock status changes.
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isConflict = msg.startsWith("409");
      setStatus({
        tone: isConflict ? "warning" : "error",
        message: msg,
      });
    } finally {
      setSavingKey(null);
    }
  }

  async function doDelete(key: MemoryKey) {
    setStatus(null);
    try {
      await fetchJSON<{ ok: boolean }>(`${PLUGIN_API}/memory/${key}`, {
        method: "DELETE",
      });
      setStatus({ tone: "success", message: `${labelFor(key)} deleted (.bak created).` });
      setConfirmDelete(null);
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatus({ tone: msg.startsWith("409") ? "warning" : "error", message: msg });
    }
  }

  function labelFor(key: MemoryKey): string {
    return key === "memory" ? "MEMORY.md" : "USER.md";
  }

  const isDirty = (key: MemoryKey) => !!data && drafts[key] !== data[key];

  return (
    <SectionShell
      title="Memory"
      subtitle={
        data
          ? `${byteCount(data.memory)} + ${byteCount(data.user)} bytes`
          : loading
            ? "Loading…"
            : undefined
      }
      actions={
        <button type="button" className="hd-btn" onClick={load} disabled={loading}>
          Refresh
        </button>
      }
    >
      {error ? <StatusBanner tone="error">{error}</StatusBanner> : null}
      {status ? <StatusBanner tone={status.tone}>{status.message}</StatusBanner> : null}
      {loading && !data ? <div className="hd-loading">Loading memory…</div> : null}

      {data ? (
        <>
          <MemoryBlock
            title="MEMORY.md"
            path={data.memory_path}
            locked={data.memory_locked}
            value={drafts.memory}
            onChange={(v) => setDrafts((d) => ({ ...d, memory: v }))}
            dirty={isDirty("memory")}
            saving={savingKey === "memory"}
            onSave={() => save("memory")}
            onReset={() => setDrafts((d) => ({ ...d, memory: data.memory }))}
            onDelete={() => setConfirmDelete("memory")}
          />
          <MemoryBlock
            title="USER.md"
            path={data.user_path}
            locked={data.user_locked}
            value={drafts.user}
            onChange={(v) => setDrafts((d) => ({ ...d, user: v }))}
            dirty={isDirty("user")}
            saving={savingKey === "user"}
            onSave={() => save("user")}
            onReset={() => setDrafts((d) => ({ ...d, user: data.user }))}
            onDelete={() => setConfirmDelete("user")}
          />
        </>
      ) : null}

      <ConfirmDialog
        open={!!confirmDelete}
        title={`Delete ${confirmDelete ? labelFor(confirmDelete) : ""}?`}
        body={
          <p style={{ margin: 0 }}>
            This will remove the file from disk. A <code>.bak</code> copy is created first,
            so you can recover it from the filesystem.
          </p>
        }
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && doDelete(confirmDelete)}
      />
    </SectionShell>
  );
}

function MemoryBlock({
  title,
  path,
  locked,
  value,
  onChange,
  dirty,
  saving,
  onSave,
  onReset,
  onDelete,
}: {
  title: string;
  path: string;
  locked: boolean;
  value: string;
  onChange: (v: string) => void;
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  onReset: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="hd-memory-block">
      <div className="hd-memory-header">
        <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
          <h3 className="hd-memory-title">{title}</h3>
          <span style={{ fontSize: "0.75rem", color: "var(--neu-muted)", fontFamily: "monospace", wordBreak: "break-all" }}>
            {path}
          </span>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {locked ? (
            <span className="hd-badge" data-tone="accent3" title="Hermes agent has a write lock">
              LOCKED
            </span>
          ) : null}
          {dirty ? (
            <span className="hd-badge" data-tone="accent">
              UNSAVED
            </span>
          ) : null}
          <span className="hd-badge" data-tone="muted">
            {byteCount(value)} bytes
          </span>
        </div>
      </div>
      <textarea
        className="hd-textarea"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
      />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button
          type="button"
          className="hd-btn"
          data-variant="primary"
          disabled={!dirty || saving}
          onClick={onSave}
        >
          {saving ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          className="hd-btn"
          disabled={!dirty || saving}
          onClick={onReset}
        >
          Reset
        </button>
        <button
          type="button"
          className="hd-btn"
          data-variant="destructive"
          onClick={onDelete}
          disabled={saving}
        >
          Delete
        </button>
      </div>
    </div>
  );
}

function byteCount(s: string): string {
  try {
    return new TextEncoder().encode(s).length.toLocaleString();
  } catch {
    return String(s.length);
  }
}
