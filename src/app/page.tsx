import { redirect } from "next/navigation";

import { DEFAULT_AUTHED_ROUTE } from "@/lib/config";

/**
 * Root — bounce to the protected landing route. The protected shell then
 * decides (after the silent refresh) whether to stay or redirect to /login.
 */
export default function Home() {
  redirect(DEFAULT_AUTHED_ROUTE);
}
