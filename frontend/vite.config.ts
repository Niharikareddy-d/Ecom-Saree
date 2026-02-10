import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(async ({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const base = env.VITE_BASE_URL || "/";
  const plugins = [react()];
  if (mode === "development") {
    try {
      const mod = await import("lovable-tagger");
      if (mod?.componentTagger) plugins.push(mod.componentTagger());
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
<<<<<<< HEAD
      // Allowed hosts for development and production
      allowedHosts: [
        "localhost",
        "127.0.0.1",
        "7114a8347d47.ngrok-free.app",
        "ecom.speshwayhrms.com",
        "www.ecom.speshwayhrms.com",
        "ecomb.speshwayhrms.com",
        "www.ecomb.speshwayhrms.com",
      ],
      hmr: false,
      proxy: {
        "/api": {
          // Development: localhost, Production: https://ecomb.speshwayhrms.com
          target: "https://ecomb.speshwayhrms.com",
          changeOrigin: true,
=======
      strictPort: false,
      hmr: {
        host: "localhost", // HMR only on localhost to avoid issues
      },
      proxy: {
        "/api": {
          target: "http://127.0.0.1:3001",
          changeOrigin: false,
>>>>>>> 723bcc050aecce6702216b7fdb9fd377d534da14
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
<<<<<<< HEAD
          // Development: localhost, Production: https://ecomb.speshwayhrms.com
          target: "https://ecomb.speshwayhrms.com",
          changeOrigin: true,
=======
          target: "http://127.0.0.1:3001",
          changeOrigin: false,
>>>>>>> 723bcc050aecce6702216b7fdb9fd377d534da14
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
<<<<<<< HEAD
      // Allowed hosts for preview mode (production domains)
      allowedHosts: [
        "localhost",
        "127.0.0.1",
        "7114a8347d47.ngrok-free.app",
        "ecom.speshwayhrms.com",
        "www.ecom.speshwayhrms.com",
        "ecomb.speshwayhrms.com",
        "www.ecomb.speshwayhrms.com",
        "https://ecomb.speshwayhrms.com"
      ],
=======
      allowedHosts: ["localhost", "127.0.0.1"],
>>>>>>> 723bcc050aecce6702216b7fdb9fd377d534da14
      proxy: {
        "/api": {
          // Development: localhost, Production: https://ecomb.speshwayhrms.com
          target: "https://ecomb.speshwayhrms.com",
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
          // Development: localhost, Production: https://ecomb.speshwayhrms.com
          target: "https://ecomb.speshwayhrms.com",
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
