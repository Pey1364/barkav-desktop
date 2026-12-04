// FD-07p: synthetic project lists and in-memory browser storage.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addProject, cacheProjects, cachedProjects, isManualProject, loadProjects, parseProjects, projectCodeError, recentProjects, rememberProject, removeProject } from "../src/projects/projects";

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
  it("preserves optional phases and rejects malformed subphases", () => {
    const project = { id: "12345678", name: "پروژه", phases: [{ id: "p1", name: "فاز", subphases: [{ id: "s1", name: "زیرفاز" }] }] };
    expect(cacheProjects({ ...value, projects: [project] })).toEqual([project]);
    expect(cachedProjects()).toEqual([project]);
    expect(() => parseProjects({ ...value, projects: [{ ...project, phases: [{ id: "p", name: "فاز", subphases: [{}] }] }] })).toThrow();
  });
  it("accepts a published phase without subphases and does not invent any", () => {
    const project = { id: "12345678", name: "پروژه", phases: [{ id: "p1", name: "فاز" }] };
    expect(cacheProjects({ ...value, projects: [project] })[0].phases).toEqual([{ ...project.phases[0], subphases: [] }]);
    expect(cachedProjects()[0].phases?.[0].subphases).toEqual([]);
    expect(() => parseProjects({ ...value, projects: [{ ...project, phases: [{ ...project.phases[0], subphases: null }] }] })).toThrow();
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
  it("validates codes and adds and removes local projects", () => {
    expect(projectCodeError("۱۲۳۴۵۶۷۸")).toBeNull();
    expect(projectCodeError("1234567")).toBeTruthy();
    expect(projectCodeError("1234567x")).toBeTruthy();
    expect(addProject(" نمونه ", "۱۲۳۴۵۶۷۸")).toEqual({id: "12345678", name: "نمونه"});
    expect(() => addProject("دیگر", "12345678")).toThrow();
    rememberProject("12345678");
    expect(isManualProject("12345678")).toBe(true);
    removeProject("12345678");
    expect(recentProjects()).toEqual([]);
  });
  it("merges local projects and lets Drive replace a matching code", () => {
    addProject("محلی", "12345678");
    addProject("دیگر", "87654321");
    rememberProject("12345678");
    cacheProjects({version: 1, updated_at: "now", projects: [{id: "12345678", name: "نام Drive"}]});
    expect(recentProjects()).toEqual([{id: "12345678", name: "نام Drive"}, {id: "87654321", name: "دیگر"}]);
    expect(isManualProject("12345678")).toBe(false);
  });
  it("loads and caches only the named sealed project list", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ name: "projects.json" }) })));
    expect(await loadProjects("test-passphrase")).toEqual([{ id: "p", name: "پروژه" }]);
    expect(cachedProjects()).toEqual([{ id: "p", name: "پروژه" }]);
    vi.unstubAllGlobals();
  });
});
