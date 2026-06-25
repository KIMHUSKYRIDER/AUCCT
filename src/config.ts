export interface AppConfig {
  port: number;
  host: string;
  apiKey: string;
  dataDir: string;
  publicBaseUrl: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const port = Number(env.AUCCT_PORT ?? 4242);
  const host = env.AUCCT_HOST ?? "0.0.0.0";
  return {
    port,
    host,
    apiKey: env.AUCCT_API_KEY ?? "aucct_dev_key_change_me",
    dataDir: env.AUCCT_DATA_DIR ?? "./data",
    publicBaseUrl: env.AUCCT_PUBLIC_URL ?? `http://localhost:${port}`,
  };
}
