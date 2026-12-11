"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { signOutAction } from "@/app/auth-actions";
import { adjustMeasurementAction, deleteHabitAction, setHabitArchivedAction, setMeasurementAction, toggleCompletionAction } from "@/app/habit-actions";
import type { Habit } from "@/lib/habits/types";
import { countTrackingTypes, getCompletionRate, getScheduledHabits } from "@/lib/habits/metrics";
import { HabitForm } from "./habit-form";

type DashboardProps = { status: "ready"; user: { id: string; email: string; displayName: string }; habits: Habit[]; today: string; timezone: string; greeting: string };
const weekdayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function DashboardClient({ data }: { data: DashboardProps }) {
  const [query, setQuery] = useState("");
  const [activeNav, setActiveNav] = useState<"Overview" | "My habits" | "Archived">("Overview");
  const [editing, setEditing] = useState<Habit | null | undefined>(undefined);
  const [dark, setDark] = useState(false);
  const [busy, startTransition] = useTransition();
  const [actionError, setActionError] = useState("");
  const [manualValues, setManualValues] = useState<Record<string, string>>({});
  const router = useRouter();
  const dayIndex = new Date(`${data.today}T00:00:00Z`).getUTCDay();
  const activeHabits = data.habits.filter((habit) => !habit.isArchived);
  const scheduledHabits = getScheduledHabits(data.habits, dayIndex);
  const visiblePool = activeNav === "Archived" ? data.habits.filter((habit) => habit.isArchived) : activeNav === "My habits" ? activeHabits : scheduledHabits;
  const visibleHabits = useMemo(() => visiblePool.filter((habit) => habit.name.toLowerCase().includes(query.toLowerCase())), [visiblePool, query]);
  const completedCount = scheduledHabits.filter((habit) => habit.todayComplete).length;
  const completionRate = getCompletionRate(scheduledHabits);
  const trackingCounts = countTrackingTypes(data.habits);
  const todayLabel = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${data.today}T12:00:00Z`));

  function runMutation(mutation: () => Promise<{ error?: string | null }>) {
    setActionError("");
    startTransition(async () => {
      const result = await mutation();
      if (result.error) setActionError(result.error);
      else router.refresh();
    });
  }

  function removeHabit(habit: Habit) {
    if (!window.confirm(`Delete “${habit.name}” and its history? This cannot be undone.`)) return;
    runMutation(() => deleteHabitAction(habit.id));
  }

  function updateArchive(habit: Habit, archived: boolean) {
    runMutation(() => setHabitArchivedAction(habit.id, archived));
  }

  function saveManualProgress(habit: Habit) {
    const value = Number(manualValues[habit.id]);
    if (!Number.isFinite(value) || value < 0) { setActionError("Enter a valid progress value of zero or more."); return; }
    runMutation(() => setMeasurementAction(habit.id, value));
  }

  return <div className={`app-shell${dark ? " dark" : ""}`}>
    <aside className="sidebar">
      <a className="brand" href="/dashboard" aria-label="Flint home"><span className="brand-mark">f</span><span>flint<span className="brand-period">.</span></span></a>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="main-nav" aria-label="Main navigation">
        {([["Overview", "⌂"], ["My habits", "◉"], ["Archived", "▱"]] as const).map(([label, icon]) => <button key={label} className={`nav-item${activeNav === label ? " active" : ""}`} onClick={() => setActiveNav(label)}><span className="nav-icon">{icon}</span>{label}{label === "My habits" && <span className="nav-count">{activeHabits.length}</span>}</button>)}
      </nav>
      <div className="sidebar-bottom"><div className="streak-card"><div className="streak-top"><span className="flame">✦</span><span className="streak-number">One day at a time</span></div><p>Your routine is yours to shape. Keep showing up in ways that fit.</p><div className="streak-note">Your timezone <b>{data.timezone}</b></div></div><div className="profile-button"><span className="avatar">{data.user.displayName.slice(0, 1).toUpperCase()}</span><span className="profile-copy"><b>{data.user.displayName}</b><small>{data.user.email}</small></span><form action={signOutAction}><button className="signout-button" aria-label="Sign out" title="Sign out">↗</button></form></div></div>
    </aside>

    <main className="main-content" id="overview">
      <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <b>{activeNav}</b></div><div className="top-actions"><label className="search-box"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search habits..." aria-label="Search habits"/><kbd>⌘ K</kbd></label><button className="icon-button" aria-label="Toggle theme" title="Toggle theme" onClick={() => setDark(!dark)}>{dark ? "☼" : "◐"}</button></div></header>
      <section className="welcome-row"><div><div className="date-label">{todayLabel.toUpperCase()}</div><h1>{data.greeting}, {data.user.displayName}<span className="sun-icon">✳</span></h1><p className="welcome-subtitle">A little progress each day adds up to big results.</p></div><button className="primary-button" onClick={() => setEditing(null)}><span>＋</span> New habit</button></section>
      {actionError && <div className="dashboard-error" role="alert">{actionError}<button onClick={() => setActionError("")} aria-label="Dismiss message">×</button></div>}

      <section className="stats-grid" aria-label="Your routine">
        <article className="stat-card"><div className="stat-heading">TODAY’S PROGRESS <span className="stat-icon green">◔</span></div><div className="stat-value">{completionRate}<span>%</span></div><div className="stat-foot"><div className="progress-track"><i style={{ width: `${completionRate}%` }}/></div><small>{completedCount} of {scheduledHabits.length} scheduled</small></div></article>
        <article className="stat-card"><div className="stat-heading">ACTIVE HABITS <span className="stat-icon peach">◉</span></div><div className="stat-value">{activeHabits.length}<span className="value-unit"> habits</span></div><div className="stat-foot"><small>Across all tracking types</small></div></article>
        <article className="stat-card"><div className="stat-heading">SCHEDULED TODAY <span className="stat-icon yellow">▦</span></div><div className="stat-value">{scheduledHabits.length}<span className="value-unit"> habits</span></div><div className="stat-foot"><small>{activeHabits.length - scheduledHabits.length} taking a rest day</small></div></article>
        <article className="stat-card"><div className="stat-heading">MEASURABLE TARGETS <span className="stat-icon lavender">⌁</span></div><div className="stat-value">{activeHabits.filter((habit) => habit.trackingType === "measurable_target").length}<span className="value-unit"> habits</span></div><div className="stat-foot"><small>Progress saved as you go</small></div></article>
      </section>

      <div className="content-grid"><section className="habits-panel"><div className="panel-heading"><div><div className="section-kicker">{activeNav === "Archived" ? "PAST ROUTINES" : "YOUR ROUTINE"}</div><h2>{activeNav === "Archived" ? "Archived habits" : activeNav === "My habits" ? "All habits" : "Today’s habits"} <span className="muted-count">{activeNav === "Overview" ? `${completedCount}/${scheduledHabits.length}` : visibleHabits.length}</span></h2></div><button className="text-button" onClick={() => setActiveNav(activeNav === "My habits" ? "Overview" : "My habits")}>{activeNav === "My habits" ? "Today’s view" : "All habits"} <span>↗</span></button></div>
        {visibleHabits.length ? <div className="habit-list">{visibleHabits.map((habit) => <article className={`habit-row${habit.todayComplete ? " completed" : ""}`} key={habit.id}>
          <div className="habit-symbol" style={{ backgroundColor: `${habit.color}24`, color: habit.color }}>{habit.icon}</div>
          <div className="habit-main"><div className="habit-title-line"><h3>{habit.name}</h3><span className="category-tag">{habit.category}</span></div><div className="habit-meta"><span>{habit.trackingType === "simple_daily" ? "Daily habit" : habit.trackingType === "flexible_schedule" ? habit.weekdays.map((day) => weekdayLabels[day]).join(" · ") || "No days selected" : `${habit.currentValue} / ${habit.targetValue} ${habit.targetUnit}`}</span>{habit.trackingType === "measurable_target" && <div className="measure-track"><i style={{ width: `${Math.min(100, habit.currentValue / (habit.targetValue || 1) * 100)}%` }}/></div>}</div></div>
          {activeNav === "Archived" ? <button className="secondary-button restore-button" disabled={busy} onClick={() => updateArchive(habit, false)}>Restore</button> : <div className="habit-actions"><button className="habit-icon-button" onClick={() => setEditing(habit)} aria-label={`Edit ${habit.name}`} title="Edit">✎</button><button className="habit-icon-button" onClick={() => updateArchive(habit, true)} aria-label={`Archive ${habit.name}`} title="Archive">▱</button><button className="habit-icon-button delete-icon" onClick={() => removeHabit(habit)} aria-label={`Delete ${habit.name}`} title="Delete">×</button></div>}
          {!habit.isArchived && habit.trackingType === "measurable_target" ? <div className="measurement-actions"><div className="measure-controls"><button disabled={busy || habit.currentValue <= 0} aria-label={`Decrease ${habit.name}`} onClick={() => runMutation(() => adjustMeasurementAction(habit.id, -(habit.targetUnit?.toLowerCase().startsWith("l") ? 0.2 : 1)))}>−</button><button disabled={busy || habit.currentValue >= (habit.targetValue ?? 0)} aria-label={`Increase ${habit.name}`} onClick={() => runMutation(() => adjustMeasurementAction(habit.id, habit.targetUnit?.toLowerCase().startsWith("l") ? 0.2 : 1))}>＋</button><span className="measure-percent">{habit.targetValue ? Math.round(habit.currentValue / habit.targetValue * 100) : 0}%</span></div><form className="manual-progress" onSubmit={(event) => { event.preventDefault(); saveManualProgress(habit); }}><input aria-label={`Set ${habit.name} progress`} type="number" min="0" max={habit.targetValue ?? undefined} step="any" placeholder="Enter value" value={manualValues[habit.id] ?? String(habit.currentValue)} onChange={(event) => setManualValues((current) => ({ ...current, [habit.id]: event.target.value }))}/><button disabled={busy}>Save</button></form></div> : !habit.isArchived && <button className={`check-button${habit.todayComplete ? " checked" : ""}`} disabled={busy} onClick={() => runMutation(() => toggleCompletionAction(habit.id, !habit.todayComplete))} aria-label={`${habit.todayComplete ? "Undo" : "Complete"} ${habit.name}`}>{habit.todayComplete ? "✓" : ""}</button>}
        </article>)}</div> : <div className="habit-empty"><span className="empty-symbol">✳</span><h3>{query ? "No matching habits" : activeNav === "Archived" ? "No archived habits" : activeNav === "Overview" && activeHabits.length ? "Nothing scheduled today" : "A fresh start"}</h3><p>{query ? "Try another search term." : activeNav === "Overview" && activeHabits.length ? "Take a rest day or browse all your habits." : activeNav === "Archived" ? "Habits you archive will be kept here." : "Create one small habit to get started. You can mix daily, scheduled and measurable habits."}</p>{!query && activeNav !== "Archived" && <button className="primary-button" onClick={() => setEditing(null)}>＋ Create your first habit</button>}{activeNav === "Overview" && activeHabits.length > 0 && <button className="text-button" onClick={() => setActiveNav("My habits")}>Browse all habits ↗</button>}</div>}
        {activeNav !== "Archived" && <button className="add-habit-link" onClick={() => setEditing(null)}><span>＋</span> Add a habit to your day</button>}
      </section>

      <section className="focus-panel"><div className="panel-heading"><div><div className="section-kicker">YOUR MOMENTUM</div><h2>Build your rhythm</h2></div><span className="period-select">{data.timezone}</span></div><div className="momentum-summary"><div className="momentum-ring" style={{ ["--progress" as string]: `${completionRate}%` }}><span>{completionRate}%</span></div><p><b>{completedCount} of {scheduledHabits.length}</b><br/>habits completed today</p></div><div className="tracking-breakdown">{([ ["simple_daily", "Daily habits", "green"], ["flexible_schedule", "Flexible schedule", "peach"], ["measurable_target", "Measurable targets", "lavender"] ] as const).map(([type, label, swatch]) => <div className="breakdown-row" key={type}><span><i className={swatch}/>{label}</span><b>{trackingCounts[type]}</b></div>)}</div><div className="insight-note"><span className="insight-icon">✧</span><p><b>Every routine is personal.</b> Choose a pace that works for you.</p></div></section></div>

      <section className="bottom-grid"><div className="heatmap-panel"><div className="panel-heading"><div><div className="section-kicker">YOUR PROGRESS, OVER TIME</div><h2>Activity history</h2></div><span className="text-button">Recent activity</span></div><div className="history-empty"><span>▦</span><p>Your completed days will build into an activity history here.</p></div></div><div className="quote-card"><div className="quote-mark">“</div><blockquote>Small steps every day lead to big change over time.</blockquote><div className="quote-footer"><span>YOUR DAILY REMINDER</span><span className="quote-spark">✳</span></div></div></section>
      <footer className="page-footer"><span>Made for the person you’re becoming.</span><span>FLINT <b>·</b> Build consistency.</span></footer>
    </main>
    {editing !== undefined && <HabitForm habit={editing ?? undefined} onClose={() => setEditing(undefined)}/>}
  </div>;
}
