// Typed accessor for window.__HERMES_PLUGIN_SDK__.
// Mirrors the registry.ts surface in hermes-agent/web.

export interface SessionInfo {
  id: string;
  source: string | null;
  model: string | null;
  title: string | null;
  started_at: number;
  ended_at: number | null;
  last_active: number;
  is_active: boolean;
  message_count: number;
  tool_call_count: number;
  input_tokens: number;
  output_tokens: number;
  preview: string | null;
}

export interface PaginatedSessions {
  sessions: SessionInfo[];
  total: number;
  limit: number;
  offset: number;
}

export interface SessionMessage {
  role: "user" | "assistant" | "system" | "tool";
  content: string | null;
  tool_calls?: Array<{ id: string; function: { name: string; arguments: string } }>;
  tool_name?: string;
  tool_call_id?: string;
  timestamp?: number;
}

export interface SessionMessagesResponse {
  session_id: string;
  messages: SessionMessage[];
}

export interface SessionSearchResult {
  session_id: string;
  snippet: string;
  role: string | null;
  source: string | null;
  model: string | null;
  session_started: number | null;
}

export interface SessionSearchResponse {
  results: SessionSearchResult[];
}

export interface SkillInfo {
  name: string;
  description: string;
  category: string;
  enabled: boolean;
}

export interface AnalyticsResponse {
  daily: Array<{
    day: string;
    input_tokens: number;
    output_tokens: number;
    cache_read_tokens: number;
    reasoning_tokens: number;
    estimated_cost: number;
    actual_cost: number;
    sessions: number;
  }>;
  by_model: Array<{
    model: string;
    input_tokens: number;
    output_tokens: number;
    estimated_cost: number;
    sessions: number;
  }>;
  totals: {
    total_input: number;
    total_output: number;
    total_cache_read: number;
    total_reasoning: number;
    total_estimated_cost: number;
    total_actual_cost: number;
    total_sessions: number;
  };
  skills: {
    summary: {
      total_skill_loads: number;
      total_skill_edits: number;
      total_skill_actions: number;
      distinct_skills_used: number;
    };
    top_skills: Array<{
      skill: string;
      view_count: number;
      manage_count: number;
      total_count: number;
      percentage: number;
      last_used_at: number | null;
    }>;
  };
}

// ── Cron jobs (Hermes host /api/cron/jobs) ──
// Mirrors hermes-agent/web/src/lib/api.ts CronJob, with additional optional
// fields that may be present on the wire (last_status, skills, model, etc.).

export interface CronJobSchedule {
  kind: string;
  expr?: string;
  display?: string;
  minutes?: number;
  run_at?: string;
}

export interface CronJob {
  id: string;
  name?: string;
  prompt: string;
  schedule: CronJobSchedule;
  schedule_display: string;
  enabled: boolean;
  state: string; // "scheduled" | "paused" | "completed" | other
  deliver?: string;
  last_run_at?: string | null;
  next_run_at?: string | null;
  last_error?: string | null;
  // Optional fields seen in the stored jobs.json but not in web/src/lib/api.ts:
  last_status?: "ok" | "error" | null;
  skills?: string[];
  model?: string | null;
  provider?: string | null;
  base_url?: string | null;
  created_at?: string;
}

export interface CronRunInfo {
  filename: string;
  mtime: number;
  size: number;
}

export interface CronRunListResponse {
  runs: CronRunInfo[];
}

export interface CronRunContent {
  filename: string;
  mtime: number;
  size: number;
  content: string;
}

interface PluginSDK {
  React: typeof import("react");
  api: {
    getSessions: (limit?: number, offset?: number) => Promise<PaginatedSessions>;
    getSessionMessages: (id: string) => Promise<SessionMessagesResponse>;
    deleteSession: (id: string) => Promise<{ ok: boolean }>;
    searchSessions: (q: string) => Promise<SessionSearchResponse>;
    getSkills: () => Promise<SkillInfo[]>;
    toggleSkill: (name: string, enabled: boolean) => Promise<{ ok: boolean }>;
    getAnalytics: (days: number) => Promise<AnalyticsResponse>;
  };
  fetchJSON: <T>(url: string, init?: RequestInit) => Promise<T>;
  components: Record<string, any>;
  utils: {
    cn: (...args: any[]) => string;
    timeAgo: (unix: number) => string;
    isoTimeAgo: (iso: string) => string;
  };
}

declare global {
  interface Window {
    __HERMES_PLUGIN_SDK__: PluginSDK;
    __HERMES_PLUGINS__: { register: (name: string, component: any) => void };
  }
}

export const SDK: PluginSDK = (window as any).__HERMES_PLUGIN_SDK__;
export const { api, fetchJSON, utils } = SDK;
export const cn = utils.cn;
export const timeAgo = utils.timeAgo;

// Backend plugin API base.
export const PLUGIN_API = "/api/plugins/hermes-dashboard";
