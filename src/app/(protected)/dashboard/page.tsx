import { Suspense } from "react";
import { getDashboardData } from "@/lib/habits/dashboard-data";
import { DashboardClient } from "@/components/dashboard/dashboard-client";

async function DashboardContents() {
  const data = await getDashboardData();
  if (data.status !== "ready") return <main className="dashboard-state"><a className="brand" href="/login"><span className="brand-mark">f</span><span>flint<span className="brand-period">.</span></span></a><section className="state-card"><div className="state-icon">{data.status === "setup" ? "⚙" : "↻"}</div><h1>{data.status === "setup" ? "Connect your FLINT workspace" : "We couldn’t load your workspace"}</h1><p>{data.message}</p>{data.status === "error" && <a className="primary-button" href="/login">Return to sign in</a>}</section></main>;
  return <DashboardClient data={data} />;
}

function DashboardLoading() {
  return <main className="dashboard-state" aria-label="Loading dashboard"><div className="state-card"><span className="spinner state-spinner"/><p>Loading your workspace…</p></div></main>;
}

export default function DashboardPage() {
  return <Suspense fallback={<DashboardLoading/>}><DashboardContents/></Suspense>;
}
