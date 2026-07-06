import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import { fileURLToPath } from "node:url";

// Vitest config (ESM .mts so ESM-only plugins like vite-tsconfig-paths load).
// Uses the same `@/*` path alias as the app and a jsdom environment for React /
// Testing Library. Tests are co-located as *.test.ts(x) next to the code.
export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  resolve: {
    alias: {
      // `server-only` throws when imported outside a server bundle; stub it so
      // server modules (BFF env/exchange) remain unit-testable.
      "server-only": fileURLToPath(
        new URL("./test/server-only-stub.ts", import.meta.url),
      ),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
