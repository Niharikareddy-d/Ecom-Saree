import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(async ({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const base = env.VITE_BASE_URL || "/";
  const apiBase = env.VITE_API_BASE_URL || "";
  const basePlugins = [
    react(),
    {
      name: "html-transform",
      transformIndexHtml(html: string) {
        return html.replace(/__VITE_API_BASE_URL__/g, apiBase);
      },
    },
  ];
  const plugins = [...basePlugins];
  if (mode === "development") {
    try {
      const mod = await import("lovable-tagger");
      if (mod?.componentTagger) plugins.push(mod.componentTagger() as any);
    } catch (e) { void e; }
    
    // Filter console errors for ECONNREFUSED proxy errors
    const originalError = console.error;
    console.error = (...args: any[]) => {
      const message = args.join(" ");
      if (message.includes("http proxy error") && message.includes("ECONNREFUSED")) {
        return; // Suppress ECONNREFUSED proxy errors
      }
      originalError.apply(console, args);
    };
  }
  return {
    base,
    server: {
      host: "0.0.0.0", // Listen on all network interfaces (IPv4)
      port: 8080,
      strictPort: false,
      hmr: {
        host: "localhost", // HMR only on localhost to avoid issues
      },
      proxy: {
        "/api": {
          target: "http://127.0.0.1:3001",
          changeOrigin: false,
          secure: false,
          timeout: 10000,
          ws: true,
          configure: (proxy: any, _options: any) => {
            proxy.on("error", (err: any, _req: any, _res: any) => {
              // Suppress connection refused errors when backend is not running
              if (err.code === "ECONNREFUSED") {
                // Silently ignore - backend is not running
                return;
              }
              console.error("Proxy error:", err);
            });
          },
        },
        "/uploads": {
          target: "http://127.0.0.1:3001",
          changeOrigin: false,
          secure: false,
          timeout: 10000,
          configure: (proxy: any, _options: any) => {
            proxy.on("error", (err: any, _req: any, _res: any) => {
              if (err.code === "ECONNREFUSED") {
                // Silently ignore - backend is not running
                return;
              }
              console.error("Proxy error:", err);
            });
          },
        },
      },
    },
    preview: {
      host: "::",
      port: 8080,
      allowedHosts: ["localhost", "127.0.0.1"],
      proxy: {
        "/api": {
          target: "http://localhost:3001",
          changeOrigin: true,
          secure: false,
          timeout: 10000,
          configure: (proxy: any, _options: any) => {
            proxy.on("error", (err: any, _req: any, _res: any) => {
              if (err.code !== "ECONNREFUSED") {
                console.error("Proxy error:", err);
              }
            });
          },
        },
        "/uploads": {
          target: "http://localhost:3001",
          changeOrigin: true,
          secure: false,
          timeout: 10000,
          configure: (proxy: any, _options: any) => {
            proxy.on("error", (err: any, _req: any, _res: any) => {
              if (err.code !== "ECONNREFUSED") {
                console.error("Proxy error:", err);
              }
            });
          },
        },
      },
    },
    plugins,
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
