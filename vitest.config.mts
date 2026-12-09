import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.{ts,tsx}"],
    restoreMocks: true,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        // Next.js route shells: covered by axe, Lighthouse and the live end-to-end run.
        "src/app/**/page.tsx",
        "src/app/layout.tsx",
        "src/app/error.tsx",
        "src/app/not-found.tsx",
        // Cloud adapters that need real Firestore / OIDC: covered by VERIFICATION.md.
        "src/server/repo/firestore.ts",
        "src/server/repo/gcp-auth.ts",
      ],
      thresholds: { lines: 85, functions: 85, branches: 75, statements: 85 },
    },
  },
});
