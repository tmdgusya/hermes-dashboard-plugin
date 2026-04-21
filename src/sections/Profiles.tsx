import * as React from "react";
import { fetchJSON, PLUGIN_API } from "../sdk";
import { DetailView, SectionShell, StatusBanner } from "../primitives";

interface ProfileInfo {
  name: string;
  path: string;
  is_default: boolean;
  auth: boolean;
  channel_count: number;
  discord_thread_count: number;
  skill_count: number;
  session_count: number;
  active: boolean;
}

interface ProfilesResponse {
  active: string;
  profiles: ProfileInfo[];
}

export function ProfilesSection() {
  const [data, setData] = React.useState<ProfilesResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<ProfileInfo | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchJSON<ProfilesResponse>(`${PLUGIN_API}/profiles`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  if (selected) {
    return (
      <DetailView
        title={selected.name}
        onBack={() => setSelected(null)}
        meta={
          <>
            {selected.active ? (
              <span className="hd-badge" data-tone="accent3">
                ACTIVE
              </span>
            ) : null}
            {selected.is_default ? (
              <span className="hd-badge" data-tone="accent2">
                DEFAULT
              </span>
            ) : null}
            <span style={{ fontFamily: "monospace" }}>{selected.path}</span>
          </>
        }
      >
        <div className="hd-numcard-grid">
          <NumberFact label="Auth" value={selected.auth ? "Yes" : "No"} variant={selected.auth ? "accent3" : "default"} />
          <NumberFact label="Channels" value={selected.channel_count} />
          <NumberFact label="Discord threads" value={selected.discord_thread_count} />
          <NumberFact label="Skills" value={selected.skill_count} />
          <NumberFact label="Sessions" value={selected.session_count} />
        </div>
      </DetailView>
    );
  }

  return (
    <SectionShell
      title="Profiles"
      subtitle={
        data
          ? `${data.profiles.length} profile${data.profiles.length === 1 ? "" : "s"} · active: ${data.active}`
          : loading
            ? "Loading…"
            : undefined
      }
      actions={
        <button type="button" className="hd-btn" onClick={load}>
          Refresh
        </button>
      }
    >
      {error ? <StatusBanner tone="error">{error}</StatusBanner> : null}
      {loading && !data ? <div className="hd-loading">Loading profiles…</div> : null}

      {data ? (
        <div
          style={{
            display: "grid",
            gap: "1rem",
            gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
          }}
        >
          {data.profiles.map((p) => (
            <div
              key={p.name}
              className="hd-profile-card"
              data-active={p.active ? "true" : undefined}
              role="button"
              tabIndex={0}
              onClick={() => setSelected(p)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") setSelected(p);
              }}
              style={{ cursor: "pointer" }}
            >
              <div className="hd-profile-card-name">{p.name}</div>
              {p.is_default ? (
                <span className="hd-badge" data-tone="accent2" style={{ alignSelf: "flex-start" }}>
                  DEFAULT
                </span>
              ) : null}
              <div className="hd-profile-counts">
                <span className="hd-badge">{p.channel_count} channels</span>
                <span className="hd-badge">{p.discord_thread_count} threads</span>
                <span className="hd-badge">{p.skill_count} skills</span>
                <span className="hd-badge">{p.session_count} sessions</span>
                {p.auth ? (
                  <span className="hd-badge" data-tone="accent3">
                    AUTH
                  </span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </SectionShell>
  );
}

function NumberFact({
  label,
  value,
  variant,
}: {
  label: string;
  value: React.ReactNode;
  variant?: "default" | "accent" | "accent2" | "accent3" | "accent4";
}) {
  return (
    <div className="hd-numcard" data-variant={variant ?? "default"}>
      <div className="hd-numcard-label">{label}</div>
      <div className="hd-numcard-value">{value}</div>
    </div>
  );
}
