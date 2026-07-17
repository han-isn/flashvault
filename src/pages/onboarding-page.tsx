import { Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FlashVaultLogo } from "@/components/brand/flashvault-logo";
import { useOnboardingStore } from "@/stores/onboarding-store";

export function OnboardingPage() {
  const navigate = useNavigate();
  const completeOnboarding = useOnboardingStore((state) => state.completeOnboarding);
  const isLoading = useOnboardingStore((state) => state.isLoading);

  const handleContinue = async () => {
    try {
      await completeOnboarding();
      navigate("/discover", { replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not continue");
    }
  };

  return (
    <div className="relative flex min-h-full items-center justify-center overflow-hidden bg-background px-6 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgb(255_179_71_/_0.1),_transparent_55%)]"
      />
      <div className="relative w-full max-w-sm space-y-8 text-center">
        <FlashVaultLogo size="lg" className="mx-auto justify-center" showMark />

        <p className="text-pretty text-[15px] leading-relaxed text-muted-foreground">
          Find Flash games. Play locally. Keep the ones you want.
        </p>

        <Button
          size="lg"
          className="w-full"
          disabled={isLoading}
          onClick={() => void handleContinue()}
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Open Discover
        </Button>
      </div>
    </div>
  );
}
