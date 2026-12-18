import { useState } from "react";
import { formatWeekdayDayShortEs } from "../data/chartDateAxis";
import { useMockStore } from "../MockStoreContext";
import { CANONICAL_MOCK_DATE_ISO } from "../onboarding/dateUtils";
import { GYM_HISTORY_RECORDS, RUN_HISTORY_RECORDS } from "./entrenoData";
import {
  CalendarIcon,
  ChevronRightIcon,
  DetailBackBar,
  formatNumberEs,
  MiniMuscleThumb,
  MiniRouteThumb,
} from "./tabShared";

type HistoryFilter = "todas" | "running" | "gimnasio";

interface UnifiedHistoryRow {
  id: string;
  kind: "run" | "gym";
  dateGroup: string;
  categoryLabel: string;
  title: string;
  summaryLine: string;
  prBadge?: string;
  muscleFocus?: "upper" | "lower";
}

export function ActivityHistoryDetail() {
  const { state, setDetail } = useMockStore();
  const { profile, detailReturnTo } = state;
  const [filter, setFilter] = useState<HistoryFilter>("todas");

  const backLabel = detailReturnTo === "resumen" ? "Resumen" : "Entreno";
  const lastLiveGym = profile.lastGymSession;

  const runRows: UnifiedHistoryRow[] = RUN_HISTORY_RECORDS.map((run) => ({
    id: run.id,
    kind: "run",
    dateGroup: run.dateGroup,
    categoryLabel: run.categoryLabel,
    title: run.title,
    summaryLine: run.summaryLine,
  }));

  const gymRows: UnifiedHistoryRow[] = GYM_HISTORY_RECORDS.map((gym, index) => ({
    id: gym.id,
    kind: "gym",
    dateGroup: gym.dateGroup,
    categoryLabel: "Gimnasio · Fuerza",
    title: gym.routineName,
    summaryLine: `${formatNumberEs(gym.volumeKg)} kg · ${gym.durationMin} min · ${gym.completedSets} series · sRPE ${gym.srpe}`,
    prBadge: index === 0 ? `${gym.prCount} PRs` : undefined,
    muscleFocus: index === 0 ? "upper" : "lower",
  }));

  const orderedStaticRows: UnifiedHistoryRow[] = [
    ...(runRows[0] ? [runRows[0]] : []),
    ...(gymRows[0] ? [gymRows[0]] : []),
    ...runRows.slice(1),
    ...gymRows.slice(1),
  ];

  const allItems: UnifiedHistoryRow[] = [
    ...(lastLiveGym
      ? [
          {
            id: "latest_live",
            kind: "gym" as const,
            dateGroup: `${formatWeekdayDayShortEs(CANONICAL_MOCK_DATE_ISO)} · Hoy`,
            categoryLabel: "Gimnasio · Fuerza",
            title: lastLiveGym.routineName,
            summaryLine: `${formatNumberEs(lastLiveGym.volumeKg)} kg · ${lastLiveGym.durationMin} min · ${lastLiveGym.completedSets} series · sRPE ${lastLiveGym.srpe}`,
            prBadge: "Nueva sesión",
            muscleFocus: "upper" as const,
          },
        ]
      : []),
    ...orderedStaticRows,
  ];

  const filteredItems = allItems.filter((item) => {
    if (filter === "running") return item.kind === "run";
    if (filter === "gimnasio") return item.kind === "gym";
    return true;
  });

  // Group by dateGroup preserving chronological order (<= demo today)
  const grouped: Array<{ dateGroup: string; rows: UnifiedHistoryRow[] }> = [];
  for (const row of filteredItems) {
    const existing = grouped.find((g) => g.dateGroup === row.dateGroup);
    if (existing) {
      existing.rows.push(row);
    } else {
      grouped.push({ dateGroup: row.dateGroup, rows: [row] });
    }
  }

  return (
    <div data-testid="activity-history-detail" className="space-y-3 pb-3">
      <DetailBackBar
        backLabel={backLabel}
        title="Historial"
        onBack={() => setDetail(null)}
        rightContent={
          <button
            type="button"
            aria-label="Calendario de constancia"
            onClick={() => setDetail("consistency_calendar")}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-text-primary shadow-[0_1px_6px_rgba(28,28,30,0.08)]"
          >
            <CalendarIcon className="h-4 w-4" />
          </button>
        }
      />

      {/* Segmented filter control: Todas | Running | Gimnasio */}
      <div
        role="tablist"
        aria-label="Filtrar historial de actividades"
        className="grid grid-cols-3 rounded-full bg-border-hairline/90 p-[3px]"
      >
        {(
          [
            { id: "todas", label: "Todas" },
            { id: "running", label: "Running" },
            { id: "gimnasio", label: "Gimnasio" },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={`rounded-full py-1.5 text-[12.5px] font-semibold transition-all ${
                active
                  ? "bg-white text-text-primary shadow-[0_1px_4px_rgba(28,28,30,0.1)]"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 3-column period summary card matching History_Actividades_Unificado.png */}
      <section className="grid grid-cols-3 divide-x divide-border-hairline rounded-[22px] bg-white px-2 py-3.5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
        <div className="px-2">
          <p className="text-[11px] font-medium text-text-muted">Últimos 30 d</p>
          <p className="tabular-nums mt-0.5 text-[16px] font-extrabold text-text-primary">
            {lastLiveGym ? "19 sesiones" : "18 sesiones"}
          </p>
          <p className="tabular-nums text-[10.5px] font-medium text-text-muted">
            11 run · {lastLiveGym ? "8" : "7"} gym
          </p>
        </div>
        <div className="px-2.5">
          <p className="text-[11px] font-medium text-text-muted">Running</p>
          <p className="tabular-nums mt-0.5 text-[16px] font-extrabold text-[#005EC4]">142 km</p>
          <p className="tabular-nums text-[10.5px] font-bold text-macro-carbs">+14 % vs oct</p>
        </div>
        <div className="px-2.5">
          <p className="text-[11px] font-medium text-text-muted">Tiempo</p>
          <p className="tabular-nums mt-0.5 text-[16px] font-extrabold text-text-primary">
            19h 40m
          </p>
          <p className="tabular-nums text-[10.5px] font-medium text-text-muted">4,9 h/sem</p>
        </div>
      </section>

      {/* Chronological grouped session list (<= demo today) */}
      <div className="space-y-3">
        {grouped.map((group) => (
          <div key={group.dateGroup} className="space-y-1.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[13px] font-semibold text-text-secondary">{group.dateGroup}</h2>
              {group.rows.length > 1 && (
                <span className="text-[11.5px] font-medium text-text-muted">
                  {group.rows.length} sesiones
                </span>
              )}
            </div>

            <div className="divide-y divide-border-hairline rounded-[22px] bg-white shadow-[0_2px_10px_rgba(28,28,30,0.04)]">
              {group.rows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => {
                    if (row.kind === "run") {
                      setDetail("run_session_detail", {
                        returnTo: "activity_history",
                        runHistoryId: row.id,
                      });
                    } else {
                      setDetail("post_gym_summary", {
                        returnTo: "activity_history",
                        gymHistoryId: row.id,
                      });
                    }
                  }}
                  className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors first:rounded-t-[22px] last:rounded-b-[22px] hover:bg-[#F7F7FA]"
                >
                  {row.kind === "run" ? (
                    <MiniRouteThumb />
                  ) : (
                    <MiniMuscleThumb focus={row.muscleFocus ?? "upper"} />
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[11.5px] font-bold ${
                          row.kind === "run" ? "text-[#005EC4]" : "text-domain-strength-ink"
                        }`}
                      >
                        {row.categoryLabel}
                      </span>
                      {row.prBadge && (
                        <span className="rounded-full bg-[#E8F8EE] px-2 py-0.5 text-[10px] font-bold text-macro-carbs">
                          {row.prBadge}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[15px] font-extrabold text-text-primary">
                      {row.title}
                    </p>
                    <p className="tabular-nums truncate text-[11.5px] font-medium text-text-muted">
                      {row.summaryLine}
                    </p>
                  </div>

                  <ChevronRightIcon className="h-4 w-4 shrink-0 text-text-tertiary" />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Previous month divider matching Penpot */}
      <div className="flex items-center justify-between border-t border-border-hairline px-1 pt-3">
        <span className="text-[15px] font-extrabold text-text-primary">Octubre 2026</span>
        <span className="tabular-nums text-[12px] font-medium text-text-muted">
          21 sesiones · 125 km
        </span>
      </div>
    </div>
  );
}
