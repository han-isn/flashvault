import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { FlashVaultPreloader } from "@/components/ui/flashvault-preloader";
import { useOnboardingStore } from "@/stores/onboarding-store";

export function OnboardingGate() {
  const location = useLocation();
  const isHydrated = useOnboardingStore((state) => state.isHydrated);
  const onboardingComplete = useOnboardingStore((state) => state.onboardingComplete);
  const hydrate = useOnboardingStore((state) => state.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  if (!isHydrated) {
    return (
      <div className="flex min-h-full items-center justify-center bg-background">
        <FlashVaultPreloader compact />
      </div>
    );
  }

  if (!onboardingComplete && location.pathname !== "/onboarding") {
    return <Navigate to="/onboarding" replace />;
  }

  if (onboardingComplete && location.pathname === "/onboarding") {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
