import { redirect } from "next/navigation";

// This route intentionally has no UI: it immediately redirects into the
// authenticated dashboard flow, so it cannot provide an instant page shell.
export const instant = false;

export default function Home() {
  redirect("/dashboard");
}
