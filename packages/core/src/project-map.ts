import { execSync } from "child_process";
import * as path from "path";

/**
 * Stable identifier for "this repo". Uses the git remote URL when available,
 * falling back to the absolute path. Either way it survives moves better than
 * the folder name alone.
 */
export function repoKeyFor(cwd: string): string {
  try {
    const remote = execSync("git config --get remote.origin.url", {
      cwd,
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
    if (remote) return normalizeRemote(remote);
  } catch {
    // not a git repo or no remote — fall through
  }
  return "path:" + path.resolve(cwd);
}

function normalizeRemote(url: string): string {
  // git@github.com:foo/bar.git  →  github.com/foo/bar
  // https://github.com/foo/bar.git  →  github.com/foo/bar
  let u = url.replace(/\.git$/, "");
  const sshMatch = u.match(/^git@([^:]+):(.+)$/);
  if (sshMatch) u = sshMatch[1] + "/" + sshMatch[2];
  u = u.replace(/^https?:\/\//, "");
  return "git:" + u.toLowerCase();
}
