import { Outlet } from "react-router-dom";
import { useScrollRestoration } from "@/hooks/use-scroll-restoration";

export function PageTransition() {
  useScrollRestoration();
  return <Outlet />;
}
