import * as vscode from "vscode";
import {
  ApiClient,
  AuthError,
  getRepoMapping,
  loadConfig,
  Project,
  repoKeyFor,
  setRepoMapping,
  setToken,
} from "@antino/timesheet-core";

let statusBar: vscode.StatusBarItem;

export function activate(ctx: vscode.ExtensionContext) {
  statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBar.command = "antino.quickLogToday";
  ctx.subscriptions.push(statusBar);
  refreshStatusBar();

  ctx.subscriptions.push(
    vscode.commands.registerCommand("antino.login", login),
    vscode.commands.registerCommand("antino.whoami", whoami),
    vscode.commands.registerCommand("antino.setProject", setProjectForWorkspace),
    vscode.commands.registerCommand("antino.logEntry", logEntryFull),
    vscode.commands.registerCommand("antino.quickLogToday", quickLogToday)
  );
}

export function deactivate() {}

function workspaceCwd(): string | undefined {
  return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
}

function refreshStatusBar() {
  const cwd = workspaceCwd();
  const cfg = loadConfig();
  if (!cfg.bearer_token) {
    statusBar.text = "$(clock) Antino: login";
    statusBar.tooltip = "Run 'Antino: Login' to paste your bearer token";
    statusBar.show();
    return;
  }
  if (!cwd) {
    statusBar.text = "$(clock) Antino";
    statusBar.tooltip = "Open a folder to map it to a project";
    statusBar.show();
    return;
  }
  const m = getRepoMapping(repoKeyFor(cwd));
  statusBar.text = m ? `$(clock) ${m.project_name}` : "$(clock) Antino: pick project";
  statusBar.tooltip = m
    ? `Click to quick-log time for ${m.project_name}`
    : "Run 'Antino: Set project for this workspace'";
  statusBar.show();
}

async function login() {
  const token = await vscode.window.showInputBox({
    prompt: "Paste your Antino bearer token (from nexus.antino.ca DevTools)",
    password: true,
    ignoreFocusOut: true,
    validateInput: (v) => (v && v.split(".").length === 3 ? null : "Expected a JWT (three dot-separated segments)"),
  });
  if (!token) return;
  try {
    setToken(token);
    const client = new ApiClient();
    vscode.window.showInformationMessage(`Logged in as ${client.email}.`);
    refreshStatusBar();
  } catch (e: any) {
    vscode.window.showErrorMessage(`Login failed: ${e.message}`);
  }
}

async function whoami() {
  try {
    const client = new ApiClient();
    vscode.window.showInformationMessage(`Antino: ${client.email} (developer_id ${client.developerId})`);
  } catch (e: any) {
    vscode.window.showErrorMessage(e.message);
  }
}

async function pickProject(client: ApiClient): Promise<Project | undefined> {
  const projects = await client.listProjects();
  const picked = await vscode.window.showQuickPick(
    projects.map((p) => ({
      label: p.project_name,
      description: p.client_name,
      detail: p.id,
      project: p,
    })),
    { placeHolder: "Select a project" }
  );
  return picked?.project;
}

async function setProjectForWorkspace() {
  const cwd = workspaceCwd();
  if (!cwd) return vscode.window.showErrorMessage("Open a folder first.");
  try {
    const client = new ApiClient();
    const proj = await pickProject(client);
    if (!proj) return;
    const repo_key = repoKeyFor(cwd);
    setRepoMapping({ repo_key, project_id: proj.id, project_name: proj.project_name });
    vscode.window.showInformationMessage(`Bound this workspace to ${proj.project_name}.`);
    refreshStatusBar();
  } catch (e: any) {
    handleErr(e);
  }
}

async function logEntryFull() {
  await logEntryInteractive(false);
}

async function quickLogToday() {
  await logEntryInteractive(true);
}

async function logEntryInteractive(quick: boolean) {
  const cwd = workspaceCwd();
  if (!cwd) return vscode.window.showErrorMessage("Open a folder first.");
  try {
    const client = new ApiClient();
    const mapping = getRepoMapping(repoKeyFor(cwd));
    let projectId = mapping?.project_id;
    let projectName = mapping?.project_name;
    if (!projectId) {
      const proj = await pickProject(client);
      if (!proj) return;
      projectId = proj.id;
      projectName = proj.project_name;
      setRepoMapping({ repo_key: repoKeyFor(cwd), project_id: proj.id, project_name: proj.project_name });
    }

    const today = new Date().toISOString().slice(0, 10);
    const date = quick
      ? today
      : await vscode.window.showInputBox({
          prompt: "Entry date (YYYY-MM-DD)",
          value: today,
          validateInput: (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? null : "Use YYYY-MM-DD"),
        });
    if (!date) return;

    const hoursStr = await vscode.window.showInputBox({
      prompt: `Hours on ${projectName} (whole number)`,
      validateInput: (v) => {
        const n = Number(v);
        return Number.isInteger(n) && n >= 0 && n <= 24 ? null : "0–24";
      },
    });
    if (!hoursStr) return;
    const hours = Number(hoursStr);

    const minutes = quick
      ? 0
      : Number(
          (await vscode.window.showInputBox({
            prompt: "Minutes (0–59)",
            value: "0",
            validateInput: (v) => {
              const n = Number(v);
              return Number.isInteger(n) && n >= 0 && n < 60 ? null : "0–59";
            },
          })) ?? "0"
        );

    const description = await vscode.window.showInputBox({
      prompt: "What did you work on?",
      ignoreFocusOut: true,
    });
    if (!description) return;

    await client.logEntry({
      project_id: projectId,
      task_description: description,
      hours,
      minutes,
      entry_date: date,
    });
    vscode.window.showInformationMessage(
      `Logged ${hours}h ${minutes}m on ${date} → ${projectName}.`
    );
  } catch (e: any) {
    handleErr(e);
  }
}

function handleErr(e: unknown) {
  if (e instanceof AuthError) {
    vscode.window
      .showErrorMessage(`Antino auth: ${e.message}`, "Login")
      .then((c) => c === "Login" && vscode.commands.executeCommand("antino.login"));
  } else {
    vscode.window.showErrorMessage(`Antino: ${(e as any)?.message ?? String(e)}`);
  }
}
