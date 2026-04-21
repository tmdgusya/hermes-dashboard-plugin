import * as React from "react";
import { api, fetchJSON, PLUGIN_API } from "../sdk";
import type { SkillInfo } from "../sdk";
import {
  DetailView,
  MarkdownView,
  NeuList,
  SectionShell,
  StatusBanner,
} from "../primitives";

interface SkillDetailData {
  name: string;
  path: string;
  body: string;
  files: Array<{ name: string; is_dir: boolean; size: number | null }>;
}

export function SkillsSection() {
  const [skills, setSkills] = React.useState<SkillInfo[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState("");
  const [selectedName, setSelectedName] = React.useState<string | null>(null);
  const [toggleError, setToggleError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getSkills();
      setSkills(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function toggle(skill: SkillInfo, enabled: boolean) {
    setToggleError(null);
    // Optimistic update.
    setSkills((cur) =>
      cur ? cur.map((s) => (s.name === skill.name ? { ...s, enabled } : s)) : cur,
    );
    try {
      await api.toggleSkill(skill.name, enabled);
    } catch (err) {
      setToggleError(err instanceof Error ? err.message : String(err));
      // Rollback.
      setSkills((cur) =>
        cur
          ? cur.map((s) => (s.name === skill.name ? { ...s, enabled: !enabled } : s))
          : cur,
      );
    }
  }

  if (selectedName) {
    return <SkillDetail name={selectedName} onBack={() => setSelectedName(null)} />;
  }

  const filtered = (skills ?? []).filter((s) => {
    if (!filter) return true;
    const q = filter.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      (s.description || "").toLowerCase().includes(q) ||
      (s.category || "").toLowerCase().includes(q)
    );
  });

  const enabledCount = (skills ?? []).filter((s) => s.enabled).length;

  return (
    <SectionShell
      title="Skills"
      subtitle={
        skills ? `${enabledCount} / ${skills.length} enabled` : loading ? "Loading…" : undefined
      }
      actions={
        <>
          <input
            type="search"
            className="hd-input"
            placeholder="Filter skills…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <button type="button" className="hd-btn" onClick={load}>
            Refresh
          </button>
        </>
      }
    >
      {error ? <StatusBanner tone="error">{error}</StatusBanner> : null}
      {toggleError ? <StatusBanner tone="error">{toggleError}</StatusBanner> : null}
      {loading && !skills ? <div className="hd-loading">Loading skills…</div> : null}

      {skills ? (
        <NeuList
          items={filtered.map((s) => ({
            id: s.name,
            title: s.name,
            meta: (
              <>
                {s.category ? (
                  <span className="hd-badge" data-tone="accent4">
                    {s.category}
                  </span>
                ) : null}
                <span
                  className="hd-badge"
                  data-tone={s.enabled ? "accent3" : "muted"}
                >
                  {s.enabled ? "ENABLED" : "DISABLED"}
                </span>
              </>
            ),
            body: s.description ? (
              <span style={{ color: "var(--neu-muted)" }}>{s.description}</span>
            ) : null,
            action: (
              <label className="hd-switch" title={s.enabled ? "Disable" : "Enable"}>
                <input
                  type="checkbox"
                  checked={s.enabled}
                  onChange={(e) => toggle(s, e.target.checked)}
                />
                <span className="hd-switch-slider" />
              </label>
            ),
            onClick: () => setSelectedName(s.name),
          }))}
          empty={filter ? "No skills match." : "No skills installed."}
        />
      ) : null}
    </SectionShell>
  );
}

function SkillDetail({ name, onBack }: { name: string; onBack: () => void }) {
  const [data, setData] = React.useState<SkillDetailData | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchJSON<SkillDetailData>(`${PLUGIN_API}/skill/${encodeURIComponent(name)}`)
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [name]);

  return (
    <DetailView
      title={name}
      onBack={onBack}
      meta={data ? <span style={{ fontFamily: "monospace" }}>{data.path}</span> : null}
    >
      {error ? <StatusBanner tone="error">{error}</StatusBanner> : null}
      {loading ? <div className="hd-loading">Loading skill…</div> : null}
      {data ? (
        <>
          <div className="hd-card">
            <h3 style={{ margin: 0, fontSize: "1rem", textTransform: "uppercase" }}>
              SKILL.md
            </h3>
            {data.body ? (
              <MarkdownView source={data.body} />
            ) : (
              <div className="hd-empty">No SKILL.md found.</div>
            )}
          </div>
          <div className="hd-card">
            <h3 style={{ margin: 0, fontSize: "1rem", textTransform: "uppercase" }}>
              Files ({data.files.length})
            </h3>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 4 }}>
              {data.files.map((f) => (
                <li
                  key={f.name}
                  style={{ display: "flex", gap: 8, alignItems: "center", fontFamily: "monospace", fontSize: "0.85rem" }}
                >
                  <span>{f.is_dir ? "📁" : "📄"}</span>
                  <span>{f.name}</span>
                  {f.size !== null ? (
                    <span style={{ color: "var(--neu-muted)", fontSize: "0.75rem" }}>
                      {humanSize(f.size)}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : null}
    </DetailView>
  );
}

function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
