// FD-07p: project selection shared by capture and share.
import { useEffect, useId, useState } from "react";
import { cachedProjects, loadProjects, recentProjects, type Project } from "./projects";

export function ProjectPicker({ passphrase, value, onChange }: { passphrase: string | null; value: Project | null; onChange: (p: Project | null) => void }) {
  const [projects, setProjects] = useState(() => recentProjects(cachedProjects()));
  const [hasProjectList, setHasProjectList] = useState(() => cachedProjects().length > 0);
  const id = useId();
  useEffect(() => { if (passphrase) void loadProjects(passphrase).then(p => { setHasProjectList(p.length > 0); setProjects(recentProjects(p)); }).catch(() => undefined); }, [passphrase]);
  useEffect(() => { if (!value && projects.length) onChange(projects[0]); }, [projects, value, onChange]);
  return <div className="field"><label htmlFor={id}>پروژه</label>{hasProjectList ?
    <select id={id} className="select" value={value?.id ?? ""} onChange={e => onChange(projects.find(p => p.id === e.target.value) ?? null)}>
      {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select> : <><input id={id} className="input" value={value?.name ?? ""} placeholder="نام پروژه" onChange={e => { const name = e.target.value; onChange(name.trim() ? { id: "name:" + name.trim(), name } : null); }} />
      {projects.length > 0 && <select aria-label="پروژه‌های اخیر" className="select" value={projects.some(p => p.id === value?.id) ? value?.id : ""} onChange={e => onChange(projects.find(p => p.id === e.target.value) ?? null)}><option value="">پروژه‌های اخیر</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}</>}
  </div>;
}
