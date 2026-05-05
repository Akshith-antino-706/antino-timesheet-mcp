import { loadConfig } from "./config";
import { decodeJwt, isExpired, JwtPayload } from "./jwt";

export interface Project {
  id: string;
  project_name: string;
  client_name: string;
  project_status: string;
  onboarding_date: string;
  project_manager_name: string;
}

export interface TimesheetEntry {
  project_id: string;
  task_description: string;
  hours: number;
  minutes: number;
  entry_date: string; // YYYY-MM-DD
  developer_id: string;
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

export class ApiClient {
  private baseUrl: string;
  private token: string;
  private payload: JwtPayload;

  constructor(opts?: { token?: string; baseUrl?: string }) {
    const cfg = loadConfig();
    this.baseUrl = opts?.baseUrl ?? cfg.api_base_url;
    const token = opts?.token ?? cfg.bearer_token;
    if (!token) {
      throw new AuthError(
        "No bearer token configured. Run the `login` tool with a fresh token from nexus.antino.ca."
      );
    }
    this.token = token;
    try {
      this.payload = decodeJwt(token);
    } catch (e: any) {
      throw new AuthError("Bearer token is malformed: " + e.message);
    }
    if (isExpired(this.payload)) {
      throw new AuthError(
        `Bearer token expired at ${new Date(this.payload.exp * 1000).toISOString()}. Re-run login.`
      );
    }
  }

  get developerId(): string {
    return this.payload.developer_id;
  }

  get email(): string {
    return this.payload.email;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(this.baseUrl + path, {
      method,
      headers: {
        "accept": "application/json, text/plain, */*",
        "authorization": "Bearer " + this.token,
        "content-type": "application/json",
        "origin": "https://nexus.antino.ca",
        "referer": "https://nexus.antino.ca/",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401 || res.status === 403) {
      throw new AuthError(`API rejected token (${res.status}). Re-run login.`);
    }
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`API ${method} ${path} failed: ${res.status} ${text}`);
    }
    return (await res.json()) as T;
  }

  async listProjects(page = 1, limit = 50): Promise<Project[]> {
    const r = await this.request<{ success: boolean; data: Project[] }>(
      "GET",
      `/timesheet/projects?page=${page}&limit=${limit}`
    );
    return r.data;
  }

  async logEntry(e: Omit<TimesheetEntry, "developer_id"> & { developer_id?: string }): Promise<unknown> {
    const body: TimesheetEntry = {
      project_id: e.project_id,
      task_description: e.task_description,
      hours: e.hours,
      minutes: e.minutes,
      entry_date: e.entry_date,
      developer_id: e.developer_id ?? this.developerId,
    };
    return this.request("POST", "/timesheet/entries", body);
  }
}
