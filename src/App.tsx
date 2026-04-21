import * as React from "react";
import "./style.css";
import { SessionsSection } from "./sections/Sessions";
import { CronJobsSection } from "./sections/CronJobs";
import { SkillsSection } from "./sections/Skills";
import { TokensSection } from "./sections/Tokens";
import { ProfilesSection } from "./sections/Profiles";
import { MemorySection } from "./sections/Memory";

interface SectionDef {
  id: string;
  label: string;
  Component: React.ComponentType;
}

const SECTIONS: SectionDef[] = [
  { id: "sessions", label: "Sessions", Component: SessionsSection },
  { id: "cron", label: "Cron", Component: CronJobsSection },
  { id: "skills", label: "Skills", Component: SkillsSection },
  { id: "tokens", label: "Tokens", Component: TokensSection },
  { id: "profiles", label: "Profiles", Component: ProfilesSection },
  { id: "memory", label: "Memory", Component: MemorySection },
];

export function HermesDashboardApp() {
  const [activeId, setActiveId] = React.useState<string>(SECTIONS[0].id);
  const active = SECTIONS.find((s) => s.id === activeId) ?? SECTIONS[0];
  const Component = active.Component;

  return (
    <div className="hermes-dashboard-root">
      <nav className="hd-nav" role="tablist" aria-label="Dashboard sections">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            className="hd-nav-btn"
            data-active={s.id === activeId ? "true" : undefined}
            onClick={() => setActiveId(s.id)}
            role="tab"
            aria-selected={s.id === activeId}
          >
            {s.label}
          </button>
        ))}
      </nav>
      <main>
        <Component />
      </main>
    </div>
  );
}
