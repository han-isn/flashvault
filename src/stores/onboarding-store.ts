import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "@/lib/env";

const ONBOARDING_KEY = "flashvault.onboardingComplete";

type AuthStatePayload = {
  onboardingComplete: boolean;
};

type OnboardingStore = {
  onboardingComplete: boolean;
  isHydrated: boolean;
  isLoading: boolean;
  hydrate: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
};

async function readOnboardingComplete(): Promise<boolean> {
  if (isTauri()) {
    try {
      const state = await invoke<AuthStatePayload>("get_auth_state");
      return state.onboardingComplete;
    } catch {
      return localStorage.getItem(ONBOARDING_KEY) === "true";
    }
  }
  return localStorage.getItem(ONBOARDING_KEY) === "true";
}

async function persistOnboardingComplete(): Promise<void> {
  if (isTauri()) {
    try {
      await invoke<AuthStatePayload>("complete_onboarding");
      return;
    } catch {
      /* fall through to localStorage */
    }
  }
  localStorage.setItem(ONBOARDING_KEY, "true");
}

export const useOnboardingStore = create<OnboardingStore>((set) => ({
  onboardingComplete: false,
  isHydrated: false,
  isLoading: false,

  hydrate: async () => {
    const onboardingComplete = await readOnboardingComplete();
    set({ onboardingComplete, isHydrated: true });
  },

  completeOnboarding: async () => {
    set({ isLoading: true });
    try {
      await persistOnboardingComplete();
      set({ onboardingComplete: true });
    } finally {
      set({ isLoading: false });
    }
  },
}));
