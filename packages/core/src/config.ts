import * as fs from "fs";
import * as os from "os";
import * as path from "path";

const CONFIG_DIR = path.join(os.homedir(), ".antino");
const CONFIG_FILE = path.join(CONFIG_DIR, "config.json");

export interface RepoMapping {
  repo_key: string;
  project_id: string;
  project_name: string;
}

export interface Config {
  api_base_url: string;
  bearer_token?: string;
  repo_mappings: RepoMapping[];
}

const DEFAULT_CONFIG: Config = {
  api_base_url: "https://rms2-be.antino.ca/api/v1",
  repo_mappings: [],
};

export function configPath(): string {
  return CONFIG_FILE;
}

export function loadConfig(): Config {
  try {
    const raw = fs.readFileSync(CONFIG_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<Config>;
    return { ...DEFAULT_CONFIG, ...parsed, repo_mappings: parsed.repo_mappings ?? [] };
  } catch (err: any) {
    if (err.code === "ENOENT") return { ...DEFAULT_CONFIG };
    throw err;
  }
}

export function saveConfig(cfg: Config): void {
  fs.mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), { mode: 0o600 });
}

export function setToken(token: string): Config {
  const cfg = loadConfig();
  cfg.bearer_token = token;
  saveConfig(cfg);
  return cfg;
}

export function setRepoMapping(m: RepoMapping): Config {
  const cfg = loadConfig();
  const idx = cfg.repo_mappings.findIndex((x) => x.repo_key === m.repo_key);
  if (idx >= 0) cfg.repo_mappings[idx] = m;
  else cfg.repo_mappings.push(m);
  saveConfig(cfg);
  return cfg;
}

export function getRepoMapping(repoKey: string): RepoMapping | undefined {
  return loadConfig().repo_mappings.find((x) => x.repo_key === repoKey);
}
