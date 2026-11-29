// The board demo for the website (site-demo/): npx vite build -c vite.demo.config.ts
// Builds to dist-demo/, a page the website shows in a frame.
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [react()],
	root: "site-demo",
	base: "./",
	assetsInclude: ["**/*.lineup"],
	build: { outDir: "../dist-demo", emptyOutDir: true, chunkSizeWarningLimit: 800 },
	server: { port: 1430, fs: { allow: [".."] } },
});
