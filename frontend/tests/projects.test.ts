// FD-07p: synthetic project lists and in-memory browser storage.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cacheProjects, cachedProjects, loadProjects, parseProjects, recentProjects, rememberProject } from "../src/projects/projects";

vi.mock("../src/drive/gis", () => ({ accessToken: vi.fn(async () => "test-token") }));
vi.mock("../src/drive/drive", () => ({ findOrCreateFolder: vi.fn(async () => "folder"), listFiles: vi.fn(async () => ["unrelated", "project-file"]), downloadFile: vi.fn(async () => new Uint8Array([1])) }));
vi.mock("../src/crypto/envelope", () => ({ open: vi.fn(async () => ({ version: 1, updated_at: "now", projects: [{ id: "p", name: "پروژه" }] })) }));

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  });
});

describe("projects", () => {
  const value = { version: 1, updated_at: "2026-01-01", projects: [{ id: "a", name: "الف" }, { id: "b", name: "ب" }] };
  it("validates and caches a project list", () => {
    expect(cacheProjects(value)).toEqual(value.projects);
    expect(cachedProjects()).toEqual(value.projects);
    expect(() => parseProjects({ ...value, version: 2 })).toThrow();
    expect(() => parseProjects({ ...value, projects: [value.projects[0], value.projects[0]] })).toThrow();
  });
  it("orders projects by most recent use", () => {
    cacheProjects(value);
    rememberProject("b");
    expect(recentProjects().map((project) => project.id)).toEqual(["b", "a"]);
    rememberProject("a");
    expect(recentProjects().map((project) => project.id)).toEqual(["a", "b"]);
  });
  it("retains a manually named project as the most recent default", () => {
    rememberProject("name:نمونه");
    expect(recentProjects()[0]).toEqual({ id: "name:نمونه", name: "نمونه" });
  });
  it("loads and caches only the named sealed project list", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ name: "projects.json" }) })));
    expect(await loadProjects("test-passphrase")).toEqual([{ id: "p", name: "پروژه" }]);
    expect(cachedProjects()).toEqual([{ id: "p", name: "پروژه" }]);
    vi.unstubAllGlobals();
  });
});
