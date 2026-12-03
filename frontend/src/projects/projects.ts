// FD-07p: local project list and recent selections, with no passphrase in storage.
export interface Project { id: string; name: string }
const CACHE = "barkav.field.projects.v1";
const RECENT = "barkav.field.recentProjects.v1";

export function parseProjects(value: unknown): Project[] {
  if (!value || typeof value !== "object") throw new Error("فهرست پروژه‌ها معتبر نیست.");
  const raw = value as { version?: unknown; projects?: unknown; updated_at?: unknown };
  if (raw.version !== 1 || !Array.isArray(raw.projects) || typeof raw.updated_at !== "string") {
    throw new Error("فهرست پروژه‌ها معتبر نیست.");
  }
  const seen = new Set<string>();
  return raw.projects.map((item: unknown) => {
    if (!item || typeof item !== "object") throw new Error("فهرست پروژه‌ها معتبر نیست.");
    const project = item as Partial<Project>;
    if (typeof project.id !== "string" || !project.id.trim() || typeof project.name !== "string" || !project.name.trim() || seen.has(project.id)) {
      throw new Error("فهرست پروژه‌ها معتبر نیست.");
    }
    seen.add(project.id);
    return { id: project.id, name: project.name };
  });
}

export function cacheProjects(value: unknown): Project[] {
  const projects = parseProjects(value);
  localStorage.setItem(CACHE, JSON.stringify(value));
  return projects;
}

export function cachedProjects(): Project[] {
  try { return parseProjects(JSON.parse(localStorage.getItem(CACHE) ?? "null")); }
  catch { return []; }
}

function recentIds(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(RECENT) ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch { return []; }
}

export function recentProjects(projects: Project[] = cachedProjects()): Project[] {
  const ids = recentIds();
  const manual = ids.filter(id => id.startsWith("name:") && !projects.some(p => p.id === id)).map(id => ({ id, name: id.slice(5) }));
  return [...projects, ...manual].sort((a, b) => {
    const ai = ids.indexOf(a.id), bi = ids.indexOf(b.id);
    return (ai < 0 ? Number.MAX_SAFE_INTEGER : ai) - (bi < 0 ? Number.MAX_SAFE_INTEGER : bi);
  });
}

export function rememberProject(id: string): void {
  localStorage.setItem(RECENT, JSON.stringify([id, ...recentIds().filter((old) => old !== id)].slice(0, 20)));
}

// The metadata folder is independent from the document inbox.
export async function loadProjects(passphrase: string): Promise<Project[]> {
  const { accessToken } = await import("../drive/gis");
  const { findOrCreateFolder, listFiles, downloadFile } = await import("../drive/drive");
  const { open } = await import("../crypto/envelope");
  const token = await accessToken(false);
  const folder = await findOrCreateFolder(token, "meta");
  const ids = await listFiles(token, folder);
  for (const id of ids.reverse()) {
    try {
      const response = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?fields=name`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok || (await response.json()).name !== "projects.json") continue;
      return cacheProjects(await open(await downloadFile(token, id), passphrase));
    } catch { /* try older metadata */ }
  }
  return cachedProjects();
}
