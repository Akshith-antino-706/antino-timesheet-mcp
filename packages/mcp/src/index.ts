import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import {
  ApiClient,
  AuthError,
  configPath,
  getRepoMapping,
  loadConfig,
  repoKeyFor,
  setRepoMapping,
  setToken,
} from "@antino/timesheet-core";

const server = new Server(
  { name: "antino-timesheet", version: "0.1.0" },
  { capabilities: { tools: {} } }
);

// ---- tool schemas (zod for validation, plain JSON Schema for the protocol) ----

const LoginInput = z.object({
  bearer_token: z.string().min(20).describe("Paste a fresh JWT from nexus.antino.ca (DevTools → Network → Authorization header)."),
});

const ListProjectsInput = z.object({});

const SetProjectForRepoInput = z.object({
  cwd: z.string().describe("Absolute path to the repo root."),
  project_id: z.string().describe("Project UUID from list_projects."),
});

const GetProjectForRepoInput = z.object({
  cwd: z.string().describe("Absolute path to the repo root."),
});

const LogEntryInput = z.object({
  project_id: z.string().optional().describe("If omitted, resolved from the cwd's repo mapping."),
  cwd: z.string().optional().describe("Repo path; used to resolve project_id when not given."),
  task_description: z.string().min(1),
  hours: z.number().int().min(0).max(24),
  minutes: z.number().int().min(0).max(59),
  entry_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD")
    .describe("Entry date in YYYY-MM-DD."),
});

const WhoamiInput = z.object({});

// ---- tool list ----

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "login",
      description:
        "Save your Antino bearer token to ~/.antino/config.json. Paste a fresh JWT from nexus.antino.ca (the same one you'd see in DevTools' Authorization header). Tokens expire in ~1 hour; rerun this when calls start failing with auth errors.",
      inputSchema: zodToJsonSchema(LoginInput),
    },
    {
      name: "whoami",
      description: "Show the currently logged-in developer (decoded from the saved token).",
      inputSchema: zodToJsonSchema(WhoamiInput),
    },
    {
      name: "list_projects",
      description: "List all active timesheet projects you can log against.",
      inputSchema: zodToJsonSchema(ListProjectsInput),
    },
    {
      name: "set_project_for_repo",
      description:
        "Bind a repo (identified by its git remote, or by absolute path if no remote) to a timesheet project. Run once per repo; future log_entry calls for that repo skip the project_id arg.",
      inputSchema: zodToJsonSchema(SetProjectForRepoInput),
    },
    {
      name: "get_project_for_repo",
      description: "Look up the saved project mapping for a repo path.",
      inputSchema: zodToJsonSchema(GetProjectForRepoInput),
    },
    {
      name: "log_entry",
      description:
        "POST a timesheet entry. Pass cwd (preferred) and the tool will resolve project_id from the saved mapping, or pass project_id explicitly. developer_id is taken from the JWT.",
      inputSchema: zodToJsonSchema(LogEntryInput),
    },
  ],
}));

// ---- tool dispatch ----

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args } = req.params;
  try {
    switch (name) {
      case "login": {
        const { bearer_token } = LoginInput.parse(args);
        setToken(bearer_token);
        const client = new ApiClient(); // validates the token immediately
        return ok(`Logged in as ${client.email} (developer_id ${client.developerId}). Config saved to ${configPath()}.`);
      }
      case "whoami": {
        WhoamiInput.parse(args);
        const cfg = loadConfig();
        if (!cfg.bearer_token) return ok("Not logged in. Run the `login` tool.");
        const client = new ApiClient();
        return ok(`Logged in as ${client.email} (developer_id ${client.developerId}).`);
      }
      case "list_projects": {
        ListProjectsInput.parse(args);
        const client = new ApiClient();
        const projects = await client.listProjects();
        const lines = projects.map(
          (p) => `- ${p.project_name} (${p.client_name}) — id: ${p.id}`
        );
        return ok(`Active projects:\n${lines.join("\n")}`);
      }
      case "set_project_for_repo": {
        const { cwd, project_id } = SetProjectForRepoInput.parse(args);
        const client = new ApiClient();
        const projects = await client.listProjects();
        const proj = projects.find((p) => p.id === project_id);
        if (!proj) return err(`No project with id ${project_id}. Run list_projects.`);
        const repo_key = repoKeyFor(cwd);
        setRepoMapping({ repo_key, project_id, project_name: proj.project_name });
        return ok(`Bound repo \`${repo_key}\` → ${proj.project_name}.`);
      }
      case "get_project_for_repo": {
        const { cwd } = GetProjectForRepoInput.parse(args);
        const repo_key = repoKeyFor(cwd);
        const m = getRepoMapping(repo_key);
        if (!m) return ok(`No mapping for ${repo_key}. Run set_project_for_repo.`);
        return ok(`${repo_key} → ${m.project_name} (${m.project_id}).`);
      }
      case "log_entry": {
        const input = LogEntryInput.parse(args);
        let projectId = input.project_id;
        if (!projectId) {
          if (!input.cwd)
            return err("Provide either project_id or cwd so the project can be resolved.");
          const m = getRepoMapping(repoKeyFor(input.cwd));
          if (!m)
            return err(
              `No project mapping for that repo. Run set_project_for_repo first, or pass project_id directly.`
            );
          projectId = m.project_id;
        }
        const client = new ApiClient();
        await client.logEntry({
          project_id: projectId,
          task_description: input.task_description,
          hours: input.hours,
          minutes: input.minutes,
          entry_date: input.entry_date,
        });
        return ok(
          `Logged ${input.hours}h ${input.minutes}m on ${input.entry_date}: "${input.task_description}".`
        );
      }
      default:
        return err(`Unknown tool: ${name}`);
    }
  } catch (e: any) {
    if (e instanceof AuthError) return err(`Auth: ${e.message}`);
    if (e instanceof z.ZodError) return err(`Bad input: ${e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
    return err(e?.message ?? String(e));
  }
});

function ok(text: string) {
  return { content: [{ type: "text" as const, text }] };
}
function err(text: string) {
  return { content: [{ type: "text" as const, text }], isError: true };
}

// Minimal zod → JSON Schema converter, just enough for MCP tool input shapes.
function zodToJsonSchema(schema: z.ZodTypeAny): any {
  if (schema instanceof z.ZodObject) {
    const shape = schema.shape as Record<string, z.ZodTypeAny>;
    const properties: Record<string, any> = {};
    const required: string[] = [];
    for (const [k, v] of Object.entries(shape)) {
      properties[k] = zodToJsonSchema(v);
      if (!(v instanceof z.ZodOptional)) required.push(k);
    }
    return { type: "object", properties, ...(required.length ? { required } : {}) };
  }
  if (schema instanceof z.ZodOptional) return zodToJsonSchema(schema.unwrap());
  if (schema instanceof z.ZodString) {
    const out: any = { type: "string" };
    if ((schema as any)._def?.description) out.description = (schema as any)._def.description;
    return out;
  }
  if (schema instanceof z.ZodNumber) {
    const out: any = { type: "number" };
    if ((schema as any)._def?.description) out.description = (schema as any)._def.description;
    return out;
  }
  return { type: "string" };
}

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // stderr is fine for logs; stdout is the MCP transport.
  process.stderr.write("antino-timesheet-mcp ready\n");
}

main().catch((e) => {
  process.stderr.write("Fatal: " + (e?.stack ?? e) + "\n");
  process.exit(1);
});
