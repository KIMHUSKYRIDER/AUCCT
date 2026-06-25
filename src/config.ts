export interface AppConfig {
  port: number;
  host: string;
  apiKey: string;
  dataDir: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: Number(env.AUCCT_PORT ?? 4242),
    host: env.AUCCT_HOST ?? "0.0.0.0",
    apiKey: env.AUCCT_API_KEY ?? "aucct_dev_key_change_me",
    dataDir: env.AUCCT_DATA_DIR ?? "./data",
  };
}
