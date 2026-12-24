import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
    plugins: [react()],
    server: { proxy: { "/api": "http://localhost:3000" } }, // local development only
    build: { rollupOptions: { input: { home: "index.html", login: "login.html", portal: "portal.html", admin: "admin.html", services: "services.html" } } }
});
