import { createPrivateKey, createSign } from "node:crypto";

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

function privateKeyFromEnvironment() {
  let configured = requiredEnvironment("GITHUB_APP_PRIVATE_KEY")
    .replace(/\\r\\n|\\n|\\r/g, "\n")
    .replace(/^\uFEFF/, "")
    .trim();

  const pem = configured.match(
    /^-----BEGIN ([A-Z0-9 ]+PRIVATE KEY)-----\s*([\s\S]*?)\s*-----END \1-----$/,
  );
  if (pem) {
    const body = pem[2].replace(/\s/g, "");
    if (/^[A-Za-z0-9+/=_-]+$/.test(body)) {
      const lines = body.match(/.{1,64}/g) ?? [];
      configured = `-----BEGIN ${pem[1]}-----\n${lines.join("\n")}\n-----END ${pem[1]}-----`;
    }
  }

  const candidates = [configured];
  if (/^[A-Za-z0-9+/=_\-\s]+$/.test(configured)) {
    const compact = configured.replace(/\s/g, "");
    if (compact.length >= 100) {
      const base64 = compact.replace(/-/g, "+").replace(/_/g, "/");
      try {
        const decoded = Buffer.from(base64, "base64");
        if (decoded.length > 0) candidates.push(decoded.toString("utf8"));
      } catch {
        // Continue to the DER candidates below.
      }
      try {
        const decoded = Buffer.from(base64, "base64");
        if (decoded.length > 0) {
          candidates.push({ key: decoded, format: "der", type: "pkcs8" });
          candidates.push({ key: decoded, format: "der", type: "pkcs1" });
        }
      } catch {
        // The normal PEM parser below will report invalid input.
      }
    }
  }

  for (const candidate of candidates) {
    try {
      return createPrivateKey(candidate);
    } catch {
      // Try the next supported environment-variable representation.
    }
  }
  throw new Error(
    "GITHUB_APP_PRIVATE_KEY is not a supported PEM, base64 PEM, or base64 DER private key.",
  );
}

function appJwt() {
  const appId = requiredEnvironment("GITHUB_APP_ID");
  const privateKey = privateKeyFromEnvironment();
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ iat: now - 60, exp: now + 540, iss: appId }),
  ).toString("base64url");
  const data = `${header}.${payload}`;
  const signer = createSign("RSA-SHA256");
  signer.update(data);
  signer.end();
  return `${data}.${signer.sign(privateKey, "base64url")}`;
}

export async function createInstallationToken() {
  const installationId = requiredEnvironment("GITHUB_APP_INSTALLATION_ID");
  if (!/^\d+$/.test(installationId)) {
    throw new Error("GITHUB_APP_INSTALLATION_ID must be numeric.");
  }
  const response = await fetch(
    `${API_BASE}/app/installations/${installationId}/access_tokens`,
    {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${appJwt()}`,
        "X-GitHub-Api-Version": APP_API_VERSION,
      },
    },
  );
  if (!response.ok) throw new GitHubApiError(response.status);
  const data = await response.json();
  if (typeof data.token !== "string" || !data.token) {
    throw new Error("GitHub did not return an installation token.");
  }
  return data.token;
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
