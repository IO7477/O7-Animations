import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// `base: "./"` keeps the built showcase working from any sub-path, such as GitHub Pages.
export default defineConfig({
  base: "./",
  plugins: [react()],
});
