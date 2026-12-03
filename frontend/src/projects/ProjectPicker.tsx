// FD-07p: project selection shared by capture and share.
import { useEffect, useId, useState } from "react";
import { addProject, cachedProjects, isManualProject, loadProjects, recentProjects, removeProject, type Project } from "./projects";

export function ProjectPicker({ passphrase, value, onChange }: { passphrase: string | null; value: Project | null; onChange: (p: Project | null) => void }) {
  const [projects, setProjects] = useState(() => recentProjects());
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const id = useId();
  useEffect(() => { if (passphrase) void loadProjects(passphrase).then(p => setProjects(recentProjects(p))).catch(() => undefined); }, [passphrase]);
  useEffect(() => {
    if (!value && projects.length) onChange(projects[0]);
    else if (value) {
      const current = projects.find(p => p.id === value.id);
      if (current && current.name !== value.name) onChange(current);
    }
  }, [projects, value, onChange]);
  function add() {
    try {
      const project = addProject(name, code);
      setProjects(recentProjects(cachedProjects()));
      onChange(project);
      setName(""); setCode(""); setError(""); setAdding(false);
    } catch (e) { setError(e instanceof Error ? e.message : "افزودن پروژه انجام نشد."); }
  }
  return <div className="field" dir="rtl">
    <label htmlFor={id}>پروژه</label>
    <select id={id} className="select" value={value?.id ?? ""} onChange={e => onChange(projects.find(p => p.id === e.target.value) ?? null)}>
      {!projects.length && <option value="">پروژه‌ای ثبت نشده است</option>}
      {value && !projects.some(p => p.id === value.id) && <option value={value.id}>{value.name}</option>}
      {projects.map(p => <option key={p.id} value={p.id}>{p.id.startsWith("name:") ? p.name : `${p.name} (${p.id})`}</option>)}
    </select>
    <button className="btn-ghost" type="button" onClick={() => { setAdding(!adding); setError(""); }}>افزودن پروژه</button>
    {value && isManualProject(value.id) && <button className="btn-ghost" type="button" onClick={() => { removeProject(value.id); const next = recentProjects(); setProjects(next); onChange(next[0] ?? null); }}>حذف پروژهٔ دستی</button>}
    {adding && <div className="field">
      <label htmlFor={`${id}-name`}>نام پروژه</label><input id={`${id}-name`} className="input" value={name} onChange={e => setName(e.target.value)} />
      <label htmlFor={`${id}-code`}>کد پروژه</label><input id={`${id}-code`} className="input" inputMode="numeric" value={code} onChange={e => setCode(e.target.value)} />
      {error && <small role="alert">{error}</small>}
      <button className="btn-primary" type="button" onClick={add}>ذخیرهٔ پروژه</button>
    </div>}
  </div>;
}
