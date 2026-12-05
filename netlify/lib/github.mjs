const API_BASE = "https://api.github.com";
const APP_API_VERSION = "2022-11-28";
const EVENT_FILE = "public/data/events.json";

export class GitHubApiError extends Error {
  constructor(status) {
    super(`GitHub API request failed with status ${status}.`);
    this.status = status;
  }
}

function requiredEnvironment(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing ${name} configuration.`);
  return value;
}

function repositoryPath() {
  const owner = requiredEnvironment("GITHUB_OWNER");
  const repository = requiredEnvironment("GITHUB_REPO");
  const branch = process.env.GITHUB_BRANCH?.trim() || "main";
  if (
    !/^[A-Za-z0-9-]+$/.test(owner) ||
    !/^[A-Za-z0-9_.-]+$/.test(repository) ||
    !/^[A-Za-z0-9._/-]+$/.test(branch)
  ) {
    throw new Error("GitHub repository configuration is invalid.");
  }
  return {
    owner: encodeURIComponent(owner),
    repository: encodeURIComponent(repository),
    branch: encodeURIComponent(branch),
  };
}

async function githubRequest(url, token, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": APP_API_VERSION,
      ...(options.headers ?? {}),
    },
  });
  if (!response.ok) throw new GitHubApiError(response.status);
  return response.json();
}

export async function readEventFile(token) {
  const { owner, repository, branch } = repositoryPath();
  const url = `${API_BASE}/repos/${owner}/${repository}/contents/${EVENT_FILE}?ref=${branch}`;
  const data = await githubRequest(url, token);
  if (data.type !== "file" || typeof data.sha !== "string" || typeof data.content !== "string") {
    throw new Error("The event file is not a readable GitHub file.");
  }
  const content = Buffer.from(data.content.replace(/\s/g, ""), "base64").toString("utf8");
  const events = JSON.parse(content);
  return { events, sha: data.sha };
}

export async function writeEventFile(token, sha, events) {
  const { owner, repository, branch } = repositoryPath();
  const url = `${API_BASE}/repos/${owner}/${repository}/contents/${EVENT_FILE}`;
  const content = `${JSON.stringify(events, null, 2)}\n`;
  if (Buffer.byteLength(content, "utf8") > 900_000) {
    throw new Error("The event data is too large to update safely.");
  }
  await githubRequest(url, token, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: "Manage public EventsMC events",
      content: Buffer.from(content, "utf8").toString("base64"),
      sha,
      branch,
    }),
  });
}
