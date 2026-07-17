import type { Provider } from "@/types";

/** Sources shown in Settings. Catalog browsing is Flashpoint-only. */
export const catalogProviders: Provider[] = [
  {
    id: "flashpoint-archive",
    name: "Flashpoint Archive",
    description: "Curated Flash arcade library with logos, screenshots, and launch URLs.",
    accent: "#e85d04",
  },
  {
    id: "user-import",
    name: "User Import",
    description: "Games you brought into your library from local SWF files.",
    accent: "#f59e0b",
  },
];
