"use client";

import { useMemo, useState } from "react";

type Habit = { id: number; name: string; category: string; icon: string; color: string; done: boolean; progress?: number; target?: number; unit?: string; days?: string };

const initialHabits: Habit[] = [
  { id: 1, name: "Morning movement", category: "Fitness", icon: "↗", color: "mint", done: true, days: "Daily" },
  { id: 2, name: "Read 20 pages", category: "Learning", icon: "▤", color: "peach", done: false, progress: 12, target: 20, unit: "pages" },
  { id: 3, name: "Drink more water", category: "Health", icon: "◌", color: "blue", done: false, progress: 1.2, target: 2, unit: "L" },
  { id: 4, name: "Mindful minutes", category: "Mindfulness", icon: "✳", color: "lavender", done: false, progress: 0, target: 10, unit: "min" },
];

const week = ["M", "T", "W", "T", "F", "S", "S"];

export default function Home() {
  const [habits, setHabits] = useState(initialHabits);
  const [query, setQuery] = useState("");
  const [activeNav, setActiveNav] = useState("Overview");
  const [showForm, setShowForm] = useState(false);
  const [newHabit, setNewHabit] = useState("");
  const [dark, setDark] = useState(false);
  const complete = habits.filter((habit) => habit.done || (habit.target && (habit.progress ?? 0) >= habit.target)).length;
  const visibleHabits = useMemo(() => habits.filter((habit) => habit.name.toLowerCase().includes(query.toLowerCase())), [habits, query]);

  function toggleHabit(id: number) {
    setHabits((current) => current.map((habit) => habit.id === id ? { ...habit, done: !habit.done } : habit));
  }

  function updateProgress(id: number, delta: number) {
    setHabits((current) => current.map((habit) => habit.id === id ? { ...habit, progress: Math.max(0, Math.min(habit.target ?? 100, Number(((habit.progress ?? 0) + delta).toFixed(1)))) } : habit));
  }

  function addHabit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newHabit.trim()) return;
    setHabits((current) => [...current, { id: Date.now(), name: newHabit.trim(), category: "Personal Growth", icon: "✳", color: "mint", done: false, days: "Daily" }]);
    setNewHabit(""); setShowForm(false);
  }

  return (
    <div className={`app-shell${dark ? " dark" : ""}`}>
      <aside className="sidebar">
        <a className="brand" href="#overview" aria-label="Flint home"><span className="brand-mark">f</span><span>flint<span className="brand-period">.</span></span></a>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          {[ ["Overview", "⌂"], ["My habits", "◉"], ["Calendar", "▦"], ["Insights", "⌁"] ].map(([label, icon]) => <button key={label} className={`nav-item${activeNav === label ? " active" : ""}`} onClick={() => setActiveNav(label)}><span className="nav-icon">{icon}</span>{label}{label === "My habits" && <span className="nav-count">{habits.length}</span>}</button>)}
        </nav>
        <div className="sidebar-bottom"><div className="streak-card"><div className="streak-top"><span className="flame">✦</span><span className="streak-number">12 day streak</span></div><p>You’re building something good. Keep showing up.</p><div className="streak-dots">{week.map((day, i) => <div className={`streak-day${i < 5 ? " filled" : ""}`} key={i}><span>{day}</span><b>{i < 5 ? "✓" : "·"}</b></div>)}</div></div><button className="profile-button" onClick={() => setActiveNav("Settings")}><span className="avatar">A</span><span className="profile-copy"><b>Alex Morgan</b><small>Personal space</small></span><span className="more">···</span></button></div>
      </aside>

      <main className="main-content" id="overview">
        <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <b>{activeNav}</b></div><div className="top-actions"><label className="search-box"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search anything..." aria-label="Search habits"/><kbd>⌘ K</kbd></label><button className="icon-button" aria-label="Toggle theme" title="Toggle theme" onClick={() => setDark(!dark)}>{dark ? "☼" : "◐"}</button><button className="icon-button notification" aria-label="Notifications">♧<i /></button></div></header>
        <section className="welcome-row"><div><div className="date-label">MONDAY, DECEMBER 8</div><h1>{activeNav === "Overview" ? "Good morning, Alex" : activeNav}<span className="sun-icon">✳</span></h1><p className="welcome-subtitle">A little progress each day adds up to big results.</p></div><button className="primary-button" onClick={() => setShowForm(true)}><span>＋</span> New habit</button></section>

        <section className="stats-grid" aria-label="Your progress">
          <article className="stat-card"><div className="stat-heading">TODAY’S PROGRESS <span className="stat-icon green">◔</span></div><div className="stat-value">{habits.length ? Math.round(complete / habits.length * 100) : 0}<span>%</span></div><div className="stat-foot"><div className="progress-track"><i style={{ width: `${habits.length ? complete / habits.length * 100 : 0}%` }} /></div><small>{complete} of {habits.length} habits complete</small></div></article>
          <article className="stat-card"><div className="stat-heading">ACTIVE HABITS <span className="stat-icon peach">◉</span></div><div className="stat-value">{habits.length}<span className="value-unit"> habits</span></div><div className="stat-foot"><span className="mini-trend">↗</span><small>Keep your rhythm going</small></div></article>
          <article className="stat-card"><div className="stat-heading">CURRENT STREAK <span className="stat-icon yellow">✦</span></div><div className="stat-value">12<span className="value-unit"> days</span></div><div className="stat-foot"><span className="trend-chip">Personal best: 18 days</span></div></article>
          <article className="stat-card"><div className="stat-heading">THIS WEEK <span className="stat-icon lavender">⌁</span></div><div className="stat-value">84<span className="value-unit">%</span></div><div className="stat-foot"><div className="week-bars">{[42, 68, 52, 85, 62, 94, 70].map((height, i) => <i key={i} className={i === 5 ? "today" : ""} style={{ height: `${height}%` }} />)}</div><small>Consistency score</small></div></article>
        </section>

        <div className="content-grid"><section className="habits-panel"><div className="panel-heading"><div><div className="section-kicker">YOUR ROUTINE</div><h2>Today’s habits <span className="muted-count">{complete}/{habits.length}</span></h2></div><button className="text-button" onClick={() => setActiveNav("My habits")}>View all <span>↗</span></button></div><div className="habit-list">{visibleHabits.map((habit) => <article className={`habit-row${habit.done ? " completed" : ""}`} key={habit.id}><div className={`habit-symbol ${habit.color}`}>{habit.icon}</div><div className="habit-main"><div className="habit-title-line"><h3>{habit.name}</h3><span className="category-tag">{habit.category}</span></div><div className="habit-meta">{habit.target ? <><span>{habit.progress} / {habit.target} {habit.unit}</span><div className="measure-track"><i style={{ width: `${Math.min(100, (habit.progress ?? 0) / habit.target * 100)}%` }} /></div></> : <span>{habit.days} <span className="meta-dot">·</span> Daily habit</span>}</div></div>{habit.target ? <div className="measure-controls"><button aria-label={`Decrease ${habit.name}`} onClick={() => updateProgress(habit.id, habit.unit === "L" ? -0.2 : -1)}>−</button><button aria-label={`Increase ${habit.name}`} onClick={() => updateProgress(habit.id, habit.unit === "L" ? 0.2 : 1)}>＋</button><span className="measure-percent">{Math.round((habit.progress ?? 0) / habit.target * 100)}%</span></div> : <button className={`check-button${habit.done ? " checked" : ""}`} onClick={() => toggleHabit(habit.id)} aria-label={`${habit.done ? "Undo" : "Complete"} ${habit.name}`}>{habit.done ? "✓" : ""}</button>}</article>)}{visibleHabits.length === 0 && <div className="empty-search">No habits match “{query}”.</div>}</div><button className="add-habit-link" onClick={() => setShowForm(true)}><span>＋</span> Add a habit to your day</button></section>

          <section className="focus-panel"><div className="panel-heading"><div><div className="section-kicker">YOUR MOMENTUM</div><h2>Weekly overview</h2></div><button className="period-select">This week⌄</button></div><div className="chart-summary"><div><strong>84%</strong><span>completion rate</span></div><span className="chart-growth">↗ 12% <small>vs last week</small></span></div><div className="chart-area"><div className="chart-y-labels"><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div><div className="chart-plot"><div className="chart-gridlines"><i/><i/><i/><i/><i/></div><svg viewBox="0 0 420 160" preserveAspectRatio="none" role="img" aria-label="Weekly completion trend"><defs><linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#91c99c" stopOpacity=".24"/><stop offset="100%" stopColor="#91c99c" stopOpacity="0"/></linearGradient></defs><path d="M0 118 C28 108 34 100 60 105 S101 78 120 88 S162 91 180 69 S220 77 240 57 S280 68 300 48 S340 45 360 37 S395 31 420 21 V160 H0Z" fill="url(#chart-fill)"/><path d="M0 118 C28 108 34 100 60 105 S101 78 120 88 S162 91 180 69 S220 77 240 57 S280 68 300 48 S340 45 360 37 S395 31 420 21" fill="none" stroke="#78b985" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/><circle cx="300" cy="48" r="4" fill="#fff" stroke="#78b985" strokeWidth="2" vectorEffect="non-scaling-stroke"/></svg><div className="chart-x-labels">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span key={day}>{day}</span>)}</div></div></div><div className="insight-note"><span className="insight-icon">✧</span><p><b>You’re on a roll.</b> You’ve been most consistent on weekday mornings.</p></div></section></div>

        <section className="bottom-grid"><div className="heatmap-panel"><div className="panel-heading"><div><div className="section-kicker">SHOWING UP ADDS UP</div><h2>Your activity</h2></div><button className="text-button">Last 6 months⌄</button></div><div className="heatmap-wrap"><div className="heatmap-days"><span>Mon</span><span>Wed</span><span>Fri</span></div><div className="heatmap-grid">{Array.from({ length: 26 * 7 }, (_, i) => <i key={i} className={`heat-cell heat-${(i * 7 + Math.floor(i / 11)) % 5}`} title="Activity" />)}</div><div className="heatmap-months"><span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span><span>Dec</span></div></div><div className="heatmap-legend"><span>Less</span>{[0,1,2,3,4].map((level) => <i className={`heat-cell heat-${level}`} key={level}/>)}<span>More</span></div></div><div className="quote-card"><div className="quote-mark">“</div><blockquote>Small steps every day lead to big change over time.</blockquote><div className="quote-footer"><span>YOUR DAILY REMINDER</span><span className="quote-spark">✳</span></div></div></section>
        <footer className="page-footer"><span>Made for the person you’re becoming.</span><span>FLINT <b>·</b> Build consistency.</span></footer>
      </main>
      {showForm && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowForm(false); }}><form className="habit-modal" onSubmit={addHabit}><button type="button" className="modal-close" onClick={() => setShowForm(false)} aria-label="Close">×</button><div className="section-kicker">START SMALL</div><h2>Create a habit</h2><p>Make a little room for something that matters.</p><label htmlFor="habit-name">Habit name</label><input id="habit-name" value={newHabit} onChange={(event) => setNewHabit(event.target.value)} placeholder="e.g. Take a mindful break" autoFocus maxLength={80}/><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setShowForm(false)}>Cancel</button><button className="primary-button" type="submit">Create habit <span>→</span></button></div></form></div>}
    </div>
  );
}
