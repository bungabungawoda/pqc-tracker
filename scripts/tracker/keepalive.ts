import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const repo = process.env.TRACKER_DATA_REPO ?? "/Users/hhr/code/pqc-tracker";
const git = "/usr/bin/git";

const name = runGit(["config", "user.name"]).trim();
const email = runGit(["config", "user.email"]).trim();
if (name !== "bungabungawoda" || email !== "bungabungawoda@163.com") {
  throw new Error(`unexpected git identity in ${repo}: ${name} <${email}>`);
}

runGit(["fetch", "origin", "main"]);
runGit(["rebase", "origin/main"]);

const file = path.join(repo, "data", "keepalive.json");
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(
  file,
  `${JSON.stringify(
    {
      updated_at: new Date().toISOString(),
      purpose: "Keep the scheduled GitHub Actions workflow active",
    },
    null,
    2,
  )}\n`,
);
runGit(["add", "--", "data/keepalive.json"]);
runGit(["commit", "-m", "chore: keep tracker workflow active"]);
runGit(["push", "origin", "main"]);

function runGit(args: string[]) {
  try {
    return execFileSync(git, ["-C", repo, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    const stderr =
      error && typeof error === "object" && "stderr" in error
        ? String(error.stderr).trim()
        : "";
    throw new Error(
      `git ${args.join(" ")} failed${stderr ? `: ${stderr}` : ""}`,
    );
  }
}
