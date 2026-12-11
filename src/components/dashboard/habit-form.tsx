"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { saveHabitAction } from "@/app/habit-actions";
import { emptyHabitActionState, type Habit, type TrackingType } from "@/lib/habits/types";

const weekdays = [[1, "Monday"], [2, "Tuesday"], [3, "Wednesday"], [4, "Thursday"], [5, "Friday"], [6, "Saturday"], [0, "Sunday"]] as const;
const categories = ["Health", "Fitness", "Learning", "Development", "Productivity", "Personal Growth", "Mindfulness"];

export function HabitForm({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const [state, formAction, pending] = useActionState(saveHabitAction, emptyHabitActionState);
  const [trackingType, setTrackingType] = useState<TrackingType>(habit?.trackingType ?? "simple_daily");
  const router = useRouter();

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
      onClose();
    }
  }, [state.status, router, onClose]);

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="habit-modal habit-editor" role="dialog" aria-modal="true" aria-labelledby="habit-form-title">
      <button type="button" className="modal-close" onClick={onClose} aria-label="Close">×</button>
      <div className="section-kicker">MAKE IT YOURS</div><h2 id="habit-form-title">{habit ? "Edit habit" : "Create a habit"}</h2><p>Choose a rhythm that fits your life.</p>
      <form action={formAction} className="habit-form-fields">
        <input type="hidden" name="habitId" value={habit?.id ?? ""}/>
        <label className="auth-label">Habit name<input name="name" required maxLength={120} defaultValue={habit?.name ?? ""} placeholder="e.g. Read before bed"/></label>
        <label className="auth-label">Description <span className="optional-label">Optional</span><textarea name="description" maxLength={500} defaultValue={habit?.description ?? ""} placeholder="A little context for future you" rows={2}/></label>
        <div className="habit-form-two"><label className="auth-label">Category<input name="category" list="habit-categories" required maxLength={60} defaultValue={habit?.category ?? "Personal Growth"}/><datalist id="habit-categories">{categories.map((category) => <option key={category} value={category}/>)}</datalist></label><label className="auth-label">Icon<input name="icon" maxLength={8} defaultValue={habit?.icon ?? "✳"} aria-label="Habit icon"/></label></div>
        <label className="auth-label">Tracking method<select name="trackingType" value={trackingType} onChange={(event) => setTrackingType(event.target.value as TrackingType)}><option value="simple_daily">Simple daily</option><option value="flexible_schedule">Flexible schedule</option><option value="measurable_target">Measurable target</option></select></label>
        {trackingType === "flexible_schedule" && <fieldset className="weekday-field"><legend>Choose your days</legend><div className="weekday-options">{weekdays.map(([day, label]) => <label key={day}><input type="checkbox" name="weekdays" value={day} defaultChecked={habit ? habit.weekdays.includes(day) : true}/><span>{label.slice(0, 3)}</span></label>)}</div></fieldset>}
        {trackingType === "measurable_target" && <div className="habit-form-two"><label className="auth-label">Daily target<input name="targetValue" type="number" min="0.001" max="1000000000" step="any" required defaultValue={habit?.targetValue ?? ""} placeholder="e.g. 2"/></label><label className="auth-label">Unit<input name="targetUnit" maxLength={30} required defaultValue={habit?.targetUnit ?? ""} placeholder="litres, pages…"/></label></div>}
        <label className="auth-label color-label">Accent color<input name="color" type="color" defaultValue={habit?.color?.startsWith("#") ? habit.color : "#8DC99B"}/></label>
        {state.status === "error" && <p className="auth-message error" role="alert">{state.message}</p>}
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit" disabled={pending}>{pending ? <><span className="spinner"/> Saving…</> : habit ? "Save changes" : "Create habit"}</button></div>
      </form>
    </section>
  </div>;
}
