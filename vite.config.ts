/// <reference types="vitest" />
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // The Android app serves the build from its root, so "/" is the default.
  // Only the GitHub Pages workflow sets VITE_BASE, to "/<repo name>/".
  base: process.env.VITE_BASE || "/",
  plugins: [react()],
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
    // Most tests cover the escrow flow; src/test/cash-beta.test.tsx switches
    // this off to check the cash beta.
    env: { VITE_PAYMENTS_LIVE: "true" }
  }
});
