import {
  appState,
  applyRemotePayload,
  saveGhCreds,
  saveSyncMeta,
  saveAllToLocal
} from "./state.js";

export function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function fromBase64Utf8(b64) {
  const clean = b64.replace(/\s+/g, "");
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function buildPortfolioDataPayload(timestampIso) {
  const exportCfg = JSON.parse(JSON.stringify(appState.siteConfig));
  return {
    schemaVersion: 1,
    updatedAt: timestampIso || new Date().toISOString(),
    siteConfig: exportCfg,
    items: appState.items
  };
}

export function triggerDownloadFile(filename, content, mime = "application/json;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

export async function fetchGhDataFile() {
  const { owner, repo, branch, token } = appState.ghCreds;
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/portfolio-data.json?ref=${encodeURIComponent(branch || "main")}&t=${Date.now()}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json"
    }
  });
  if (res.status === 404) return { exists: false, sha: null, data: null };
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `GitHub API error (${res.status})`);
  }
  const meta = await res.json();
  let parsed = null;
  if (meta.content) {
    parsed = JSON.parse(fromBase64Utf8(meta.content));
  } else if (meta.download_url) {
    const rawRes = await fetch(`${meta.download_url}?t=${Date.now()}`);
    parsed = await rawRes.json();
  }
  return { exists: true, sha: meta.sha, data: parsed };
}

export async function testGhConnection() {
  const { owner, repo, token } = appState.ghCreds;
  const repoRes = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json"
      }
    }
  );
  if (!repoRes.ok) {
    const err = await repoRes.json().catch(() => ({}));
    throw new Error(err.message || `HTTP ${repoRes.status}`);
  }
  return fetchGhDataFile();
}

export async function pullLatestFromGitHub() {
  const res = await fetchGhDataFile();
  if (!res.exists || !res.data) return null;
  applyRemotePayload(res.data, true);
  return res.data;
}

export async function pushPortfolioToGitHub() {
  saveGhCreds();
  saveAllToLocal(true);

  const remoteFile = await fetchGhDataFile();
  if (
    remoteFile.exists &&
    remoteFile.data?.updatedAt &&
    appState.syncMeta.loadedRemoteUpdatedAt &&
    remoteFile.data.updatedAt > appState.syncMeta.loadedRemoteUpdatedAt
  ) {
    const pullFirst = confirm(
      "Another device published newer updates to GitHub since you opened this page.\n\nClick OK to pull the newest GitHub data first (recommended so nothing is lost), or Cancel to overwrite with your current edits."
    );
    if (pullFirst) {
      applyRemotePayload(remoteFile.data, true);
      return { action: "pulled_newer" };
    }
  }

  const nowIso = new Date().toISOString();
  const payload = buildPortfolioDataPayload(nowIso);
  const contentB64 = toBase64Utf8(JSON.stringify(payload, null, 2));
  const { owner, repo, branch, token } = appState.ghCreds;

  const putUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/portfolio-data.json`;
  const putBody = {
    message: `Update Neha Lakhwani portfolio (${appState.items.length} works)`,
    content: contentB64,
    branch: branch || "main"
  };
  if (remoteFile.sha) putBody.sha = remoteFile.sha;

  const putRes = await fetch(putUrl, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify(putBody)
  });

  if (!putRes.ok) {
    const err = await putRes.json().catch(() => ({}));
    throw new Error(err.message || `GitHub commit failed (${putRes.status})`);
  }

  appState.syncMeta.loadedRemoteUpdatedAt = nowIso;
  appState.syncMeta.hasUnsavedChanges = false;
  saveSyncMeta();

  return {
    action: "pushed",
    liveUrl: `https://${owner.toLowerCase()}.github.io/${repo}/`
  };
}
