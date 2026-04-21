import * as React from "react";
import { fetchJSON, PLUGIN_API, cn } from "../sdk";
import type {
  CronJob,
  CronRunInfo,
  CronRunListResponse,
  CronRunContent,
} from "../sdk";
import {
  DetailView,
  MarkdownView,
  NeuList,
  SectionShell,
  StatusBanner,
} from "../primitives";

type SortKey = "next_run_at" | "last_run_at" | "created_at";
type StateFilter = "all" | "scheduled" | "paused" | "completed";

const AUTO_REFRESH_MS = 12_000;

function parseIso(s: string | null | undefined): number | null {
  if (!s) return null;
  const ms = Date.parse(s);
  return Number.isFinite(ms) ? ms : null;
}

function fmtIso(s: string | null | undefined): string {
  const ms = parseIso(s);
  if (ms === null) return "—";
  try {
    return new Date(ms).toLocaleString();
  } catch {
    return s ?? "—";
  }
}

function fmtRelative(s: string | null | undefined): string {
  const ms = parseIso(s);
  if (ms === null) return "—";
  const deltaSec = Math.round((ms - Date.now()) / 1000);
  const abs = Math.abs(deltaSec);
  const future = deltaSec > 0;
  const unit = (n: number, u: string) => `${n}${u}`;
  let body: string;
  if (abs < 60) body = unit(abs, "s");
  else if (abs < 3600) body = unit(Math.round(abs / 60), "m");
  else if (abs < 86400) body = unit(Math.round(abs / 3600), "h");
  else body = unit(Math.round(abs / 86400), "d");
  return future ? `in ${body}` : `${body} ago`;
}

function fmtUnix(sec: number): string {
  try {
    return new Date(sec * 1000).toLocaleString();
  } catch {
    return String(sec);
  }
}

function jobDisplayName(j: CronJob): string {
  if (j.name && j.name.trim()) return j.name;
  const first = (j.prompt || "").slice(0, 60).replace(/\s+/g, " ").trim();
  return first ? `${first}…` : `Job ${j.id.slice(0, 8)}`;
}

function isErrorJob(j: CronJob): boolean {
  return j.last_status === "error" || Boolean(j.last_error);
}

export function CronJobsSection() {
  const [jobs, setJobs] = React.useState<CronJob[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const [stateFilter, setStateFilter] = React.useState<StateFilter>("all");
  const [query, setQuery] = React.useState("");
  const [sortKey, setSortKey] = React.useState<SortKey>("next_run_at");
  const [autoRefresh, setAutoRefresh] = React.useState(false);

  const inFlight = React.useRef(false);

  const fetchJobs = React.useCallback(async (silent: boolean) => {
    if (inFlight.current) return;
    inFlight.current = true;
    if (!silent) setLoading(true);
    try {
      const data = await fetchJSON<CronJob[]>("/api/cron/jobs");
      setJobs(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      inFlight.current = false;
      if (!silent) setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchJobs(false);
  }, [fetchJobs]);

  React.useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => fetchJobs(true), AUTO_REFRESH_MS);
    return () => window.clearInterval(id);
  }, [autoRefresh, fetchJobs]);

  // Detail view.
  if (selectedId && jobs) {
    const job = jobs.find((j) => j.id === selectedId) ?? null;
    if (!job) {
      return (
        <CronJobDetail
          jobId={selectedId}
          job={null}
          onBack={() => setSelectedId(null)}
        />
      );
    }
    return (
      <CronJobDetail
        jobId={selectedId}
        job={job}
        onBack={() => setSelectedId(null)}
      />
    );
  }

  const list = jobs ?? [];
  const filtered = filterAndSort(list, stateFilter, query, sortKey);

  return (
    <SectionShell
      title="Cron"
      subtitle={
        jobs
          ? `${filtered.length} of ${list.length} job${list.length === 1 ? "" : "s"}`
          : loading
            ? "Loading…"
            : undefined
      }
      actions={
        <>
          <input
            type="search"
            className="hd-input"
            placeholder="Search name + prompt…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className="hd-select"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value as StateFilter)}
            aria-label="State filter"
          >
            <option value="all">All states</option>
            <option value="scheduled">Scheduled</option>
            <option value="paused">Paused</option>
            <option value="completed">Completed</option>
          </select>
          <select
            className="hd-select"
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as SortKey)}
            aria-label="Sort by"
          >
            <option value="next_run_at">Sort: next run</option>
            <option value="last_run_at">Sort: last run</option>
            <option value="created_at">Sort: created</option>
          </select>
          <label className="hd-btn" style={{ cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              style={{ marginRight: 6 }}
            />
            Auto-refresh
          </label>
          <button
            type="button"
            className="hd-btn"
            onClick={() => fetchJobs(false)}
          >
            Refresh
          </button>
        </>
      }
    >
      {error ? <StatusBanner tone="error">{error}</StatusBanner> : null}
      {loading && !jobs ? <div className="hd-loading">Loading cron jobs…</div> : null}

      {jobs ? (
        <NeuList
          items={filtered.map((j) => ({
            id: j.id,
            title: (
              <span>
                {jobDisplayName(j)}
                {isErrorJob(j) ? (
                  <span
                    className="hd-badge"
                    style={{
                      marginLeft: 8,
                      background: "#b00020",
                      color: "#fff",
                      borderColor: "#b00020",
                    }}
                  >
                    ERROR
                  </span>
                ) : null}
              </span>
            ),
            meta: (
              <>
                <span className="hd-badge" data-tone="accent2">
                  {j.state || "unknown"}
                </span>
                <span className="hd-badge">{j.schedule_display || "—"}</span>
                <span>next: {fmtRelative(j.next_run_at)}</span>
                <span>last: {fmtRelative(j.last_run_at)}</span>
                {j.deliver ? (
                  <span className="hd-badge" data-tone="muted">
                    → {j.deliver}
                  </span>
                ) : null}
              </>
            ),
            body: j.last_error ? (
              <span style={{ color: "#b00020" }}>{j.last_error}</span>
            ) : null,
            onClick: () => setSelectedId(j.id),
          }))}
          empty={
            stateFilter !== "all" || query
              ? "No jobs match the current filters."
              : "No cron jobs."
          }
        />
      ) : null}
    </SectionShell>
  );
}

function filterAndSort(
  list: CronJob[],
  stateFilter: StateFilter,
  query: string,
  sortKey: SortKey,
): CronJob[] {
  const q = query.trim().toLowerCase();
  const filtered = list.filter((j) => {
    if (stateFilter !== "all" && (j.state || "").toLowerCase() !== stateFilter) {
      return false;
    }
    if (q) {
      const hay = ((j.name ?? "") + " " + (j.prompt ?? "")).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const keyOf = (j: CronJob): number => {
    if (sortKey === "next_run_at") return parseIso(j.next_run_at) ?? Number.POSITIVE_INFINITY;
    if (sortKey === "last_run_at") return -(parseIso(j.last_run_at) ?? 0);
    return -(parseIso(j.created_at) ?? 0);
  };
  return [...filtered].sort((a, b) => keyOf(a) - keyOf(b));
}

// ============================================================
// Detail view
// ============================================================

function CronJobDetail({
  jobId,
  job,
  onBack,
}: {
  jobId: string;
  job: CronJob | null;
  onBack: () => void;
}) {
  const [runs, setRuns] = React.useState<CronRunInfo[] | null>(null);
  const [runsError, setRunsError] = React.useState<string | null>(null);
  const [selectedRun, setSelectedRun] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      setRunsError(null);
      try {
        const data = await fetchJSON<CronRunListResponse>(
          `${PLUGIN_API}/cron/${encodeURIComponent(jobId)}/runs`,
        );
        if (!cancelled) setRuns(data.runs ?? []);
      } catch (err) {
        if (!cancelled) {
          setRunsError(err instanceof Error ? err.message : String(err));
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [jobId]);

  if (selectedRun) {
    return (
      <CronRunViewer
        jobId={jobId}
        filename={selectedRun}
        onBack={() => setSelectedRun(null)}
      />
    );
  }

  const title = job ? jobDisplayName(job) : `Job ${jobId.slice(0, 12)}…`;

  return (
    <DetailView
      title={title}
      onBack={onBack}
      meta={
        job ? (
          <>
            <span className="hd-badge" data-tone="accent2">
              {job.state || "unknown"}
            </span>
            <span className="hd-badge">{job.schedule_display || "—"}</span>
            {job.deliver ? (
              <span className="hd-badge" data-tone="muted">
                → {job.deliver}
              </span>
            ) : null}
            {isErrorJob(job) ? (
              <span
                className="hd-badge"
                style={{
                  background: "#b00020",
                  color: "#fff",
                  borderColor: "#b00020",
                }}
              >
                ERROR
              </span>
            ) : null}
          </>
        ) : null
      }
    >
      {job ? (
        <div className="hd-card" style={{ marginBottom: "1rem" }}>
          <div className="hd-list-row-main">
            <div style={{ display: "grid", gap: 6, fontSize: "0.9rem" }}>
              <div>
                <strong>Next run:</strong> {fmtIso(job.next_run_at)} (
                {fmtRelative(job.next_run_at)})
              </div>
              <div>
                <strong>Last run:</strong> {fmtIso(job.last_run_at)} (
                {fmtRelative(job.last_run_at)})
              </div>
              {job.last_status ? (
                <div>
                  <strong>Last status:</strong> {job.last_status}
                </div>
              ) : null}
              {job.last_error ? (
                <div style={{ color: "#b00020" }}>
                  <strong>Last error:</strong> {job.last_error}
                </div>
              ) : null}
              {job.skills && job.skills.length > 0 ? (
                <div>
                  <strong>Skills:</strong>{" "}
                  {job.skills.map((s) => (
                    <span
                      key={s}
                      className="hd-badge"
                      style={{ marginRight: 4 }}
                    >
                      {s}
                    </span>
                  ))}
                </div>
              ) : null}
              {job.model ? (
                <div>
                  <strong>Model:</strong> {job.model}
                  {job.provider ? ` (${job.provider})` : ""}
                </div>
              ) : null}
              <div>
                <strong>Schedule kind:</strong> {job.schedule?.kind ?? "—"}
                {job.schedule?.expr ? ` · ${job.schedule.expr}` : ""}
              </div>
              <div>
                <strong>Prompt:</strong>
                <pre
                  style={{
                    whiteSpace: "pre-wrap",
                    marginTop: 4,
                    fontSize: "0.85rem",
                  }}
                >
                  {job.prompt}
                </pre>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <StatusBanner tone="warning">
          Job metadata not available (job may have been removed). Showing run
          history only.
        </StatusBanner>
      )}

      <h3 style={{ margin: "1rem 0 0.5rem" }}>Run history</h3>
      {runsError ? <StatusBanner tone="error">{runsError}</StatusBanner> : null}
      {runs === null && !runsError ? (
        <div className="hd-loading">Loading runs…</div>
      ) : null}
      {runs ? (
        <NeuList
          items={runs.map((r) => ({
            id: r.filename,
            title: r.filename,
            meta: (
              <>
                <span>{fmtUnix(r.mtime)}</span>
                <span className="hd-badge" data-tone="muted">
                  {r.size.toLocaleString()} bytes
                </span>
              </>
            ),
            onClick: () => setSelectedRun(r.filename),
          }))}
          empty="No run output recorded yet."
        />
      ) : null}
    </DetailView>
  );
}

// ============================================================
// Per-run markdown viewer
// ============================================================

function CronRunViewer({
  jobId,
  filename,
  onBack,
}: {
  jobId: string;
  filename: string;
  onBack: () => void;
}) {
  const [data, setData] = React.useState<CronRunContent | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      setError(null);
      try {
        const res = await fetchJSON<CronRunContent>(
          `${PLUGIN_API}/cron/${encodeURIComponent(jobId)}/runs/${encodeURIComponent(filename)}`,
        );
        if (!cancelled) setData(res);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [jobId, filename]);

  return (
    <DetailView
      title={filename}
      onBack={onBack}
      meta={
        data ? (
          <>
            <span>{fmtUnix(data.mtime)}</span>
            <span className="hd-badge" data-tone="muted">
              {data.size.toLocaleString()} bytes
            </span>
          </>
        ) : null
      }
    >
      {error ? <StatusBanner tone="error">{error}</StatusBanner> : null}
      {!data && !error ? <div className="hd-loading">Loading run…</div> : null}
      {data ? <MarkdownView source={data.content} /> : null}
    </DetailView>
  );
}
