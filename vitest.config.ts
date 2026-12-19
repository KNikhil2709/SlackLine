import { defineConfig } from "vitest/config";

// The web app has its own tests and dependencies: run them from web/ (npm test there).
export default defineConfig({ test: { exclude: ["web/**", "node_modules/**", "cdk.out/**"] } });
