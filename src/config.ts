export interface AppConfig {
  port: number;
  host: string;
  dataDir: string;
  publicBaseUrl: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const port = Number(env.AUCCT_PORT ?? 4242);
  const host = env.AUCCT_HOST ?? "0.0.0.0";
  return {
    port,
    host,
    dataDir: env.AUCCT_DATA_DIR ?? "./data",
    publicBaseUrl: env.AUCCT_PUBLIC_URL ?? `http://localhost:${port}`,
  };
}
