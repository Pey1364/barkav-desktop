// FD-07p: local project list and recent selections, with no passphrase in storage.
export interface Subphase { id: string; name: string }
export interface Phase { id: string; name: string; subphases: Subphase[] }
export interface Project { id: string; name: string; phases?: Phase[] }
const CACHE = "barkav.field.projects.v1";
const RECENT = "barkav.field.recentProjects.v1";
const MANUAL = "barkav.field.manualProjects.v1";

export function normalizeProjectCode(code: string): string {
  return code.replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x06f0));
}

export function projectCodeError(code: string): string | null {
  return /^[0-9]{8}$/.test(normalizeProjectCode(code)) ? null : "کد پروژه باید دقیقاً ۸ رقم باشد.";
}

function manualProjects(): Project[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(MANUAL) ?? "[]");
    return Array.isArray(value) ? value.filter((p): p is Project => p && typeof p.id === "string" && /^[0-9]{8}$/.test(p.id) && typeof p.name === "string" && !!p.name.trim()) : [];
  } catch { return []; }
}

export function addProject(name: string, code: string): Project {
  const trimmed = name.trim(), id = normalizeProjectCode(code);
  if (!trimmed) throw new Error("نام پروژه را وارد کنید.");
  if (projectCodeError(code)) throw new Error(projectCodeError(code)!);
  const existing = cachedProjects().find(p => p.id === id);
  if (existing) throw new Error("پروژه‌ای با این کد وجود دارد.");
  const project = { id, name: trimmed };
  localStorage.setItem(MANUAL, JSON.stringify([...manualProjects(), project]));
  return project;
}

export function isManualProject(id: string): boolean { return manualProjects().some(p => p.id === id); }

export function removeProject(id: string): void {
  localStorage.setItem(MANUAL, JSON.stringify(manualProjects().filter(p => p.id !== id)));
  localStorage.setItem(RECENT, JSON.stringify(recentIds().filter(old => old !== id)));
}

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
    let phases: Phase[] | undefined;
    if (project.phases !== undefined) {
      if (!Array.isArray(project.phases)) throw new Error("فهرست فازها معتبر نیست.");
      phases = project.phases.map((phase: Phase) => {
        if (!phase || typeof phase.id !== "string" || !phase.id.trim() || typeof phase.name !== "string" || !phase.name.trim() || (phase.subphases !== undefined && !Array.isArray(phase.subphases))) throw new Error("فهرست فازها معتبر نیست.");
        return { id: phase.id, name: phase.name, subphases: (phase.subphases ?? []).map((sub: Subphase) => {
          if (!sub || typeof sub.id !== "string" || !sub.id.trim() || typeof sub.name !== "string" || !sub.name.trim()) throw new Error("فهرست زیرفازها معتبر نیست.");
          return { id: sub.id, name: sub.name };
        }) };
      });
    }
    return { id: project.id, name: project.name, ...(phases ? { phases } : {}) };
  });
}

export function cacheProjects(value: unknown): Project[] {
  const projects = parseProjects(value);
  localStorage.setItem(CACHE, JSON.stringify(value));
  localStorage.setItem(MANUAL, JSON.stringify(manualProjects().filter(p => !projects.some(remote => remote.id === p.id))));
  return cachedProjects();
}

export function cachedProjects(): Project[] {
  let projects: Project[] = [];
  try { projects = parseProjects(JSON.parse(localStorage.getItem(CACHE) ?? "null")); } catch { /* no cached Drive list */ }
  return [...projects, ...manualProjects().filter(p => !projects.some(remote => remote.id === p.id))];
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
