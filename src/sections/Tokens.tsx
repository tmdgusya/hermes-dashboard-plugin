import * as React from "react";
import { api } from "../sdk";
import type { AnalyticsResponse } from "../sdk";
import { NumberCard, SectionShell, StatusBanner } from "../primitives";

function fmtInt(n: number): string {
  return (n ?? 0).toLocaleString();
}

function fmtUsd(n: number): string {
  if (!n) return "$0.00";
  if (n < 0.01) return `$${n.toFixed(4)}`;
  return `$${n.toFixed(2)}`;
}

function aggregateRange(
  a: AnalyticsResponse,
  days: number,
): { input: number; output: number; cache: number; reasoning: number; cost: number; sessions: number } {
  const entries = a.daily.slice(-days);
  return entries.reduce(
    (acc, e) => ({
      input: acc.input + (e.input_tokens ?? 0),
      output: acc.output + (e.output_tokens ?? 0),
      cache: acc.cache + (e.cache_read_tokens ?? 0),
      reasoning: acc.reasoning + (e.reasoning_tokens ?? 0),
      cost: acc.cost + (e.estimated_cost ?? 0) + (e.actual_cost ?? 0),
      sessions: acc.sessions + (e.sessions ?? 0),
    }),
    { input: 0, output: 0, cache: 0, reasoning: 0, cost: 0, sessions: 0 },
  );
}

export function TokensSection() {
  const [data, setData] = React.useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAnalytics(30);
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

  const today = data ? aggregateRange(data, 1) : null;
  const week = data ? aggregateRange(data, 7) : null;
  const month = data ? aggregateRange(data, 30) : null;
  const totals = data?.totals;

  return (
    <SectionShell
      title="Token Usage"
      subtitle={
        data
          ? `${fmtInt(totals?.total_sessions ?? 0)} sessions across ${data.daily.length} days`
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
      {loading && !data ? <div className="hd-loading">Loading analytics…</div> : null}

      {data && totals ? (
        <>
          <h3 style={{ margin: 0, fontSize: "0.95rem", textTransform: "uppercase", letterSpacing: "0.08em" }}>
            Lifetime
          </h3>
          <div className="hd-numcard-grid">
            <NumberCard
              label="Input tokens"
              value={fmtInt(totals.total_input)}
              variant="accent2"
            />
            <NumberCard
              label="Output tokens"
              value={fmtInt(totals.total_output)}
              variant="accent"
            />
            <NumberCard
              label="Cache read"
              value={fmtInt(totals.total_cache_read)}
              variant="accent4"
            />
            <NumberCard
              label="Reasoning"
              value={fmtInt(totals.total_reasoning)}
              variant="accent3"
            />
            <NumberCard
              label="Estimated cost"
              value={fmtUsd(totals.total_estimated_cost)}
            />
            <NumberCard
              label="Actual cost"
              value={fmtUsd(totals.total_actual_cost)}
            />
            <NumberCard label="Sessions" value={fmtInt(totals.total_sessions)} />
          </div>

          <h3 style={{ margin: "1rem 0 0", fontSize: "0.95rem", textTransform: "uppercase", letterSpacing: "0.08em" }}>
            Windows
          </h3>
          <div className="hd-numcard-grid">
            {today ? (
              <NumberCard
                label="Today"
                value={`${fmtInt(today.input + today.output)}`}
                sub={`${fmtUsd(today.cost)} · ${fmtInt(today.sessions)} sessions`}
                variant="accent"
              />
            ) : null}
            {week ? (
              <NumberCard
                label="Past 7 days"
                value={fmtInt(week.input + week.output)}
                sub={`${fmtUsd(week.cost)} · ${fmtInt(week.sessions)} sessions`}
                variant="accent2"
              />
            ) : null}
            {month ? (
              <NumberCard
                label="Past 30 days"
                value={fmtInt(month.input + month.output)}
                sub={`${fmtUsd(month.cost)} · ${fmtInt(month.sessions)} sessions`}
                variant="accent3"
              />
            ) : null}
          </div>

          {data.by_model && data.by_model.length > 0 ? (
            <>
              <h3 style={{ margin: "1rem 0 0", fontSize: "0.95rem", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                By model
              </h3>
              <div className="hd-numcard-grid">
                {data.by_model.slice(0, 8).map((m) => (
                  <NumberCard
                    key={m.model}
                    label={m.model || "unknown"}
                    value={fmtInt(m.input_tokens + m.output_tokens)}
                    sub={`${fmtUsd(m.estimated_cost)} · ${fmtInt(m.sessions)} sessions`}
                  />
                ))}
              </div>
            </>
          ) : null}
        </>
      ) : null}
    </SectionShell>
  );
}
