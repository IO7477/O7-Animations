import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative asset paths: the built showcase works at the root (Vercel) or from any sub-path.
export default defineConfig({
  base: "./",
  plugins: [react()],
});
