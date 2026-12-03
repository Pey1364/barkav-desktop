// FD-07s: review the incoming share before sending.
import { useEffect, useState } from "react";
import type { DocumentDraft } from "../sync/service";
import { ProjectPicker } from "../projects/ProjectPicker";
import { rememberProject, type Project } from "../projects/projects";
import { toFa } from "../lib/digits";
export function ShareConfirm({ draft, passphrase, busy, onCancel, onSend }: { draft: DocumentDraft; passphrase: string | null; busy: boolean; onCancel: () => void; onSend: (draft: DocumentDraft) => void }) {
 const [caption, setCaption] = useState(draft.caption); const [project, setProject] = useState<Project | null>(null);
 const [urls, setUrls] = useState<string[]>([]);
 useEffect(() => { const next = draft.photos.map(URL.createObjectURL); setUrls(next); return () => next.forEach(URL.revokeObjectURL); }, [draft]);
 return <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="تأیید ارسال"><div className="sheet" dir="rtl"><h3>تأیید ارسال</h3>
 <div className="photos">{urls.map((url, i) => <div className="photo" key={url}><img src={url} alt={`عکس ${toFa(i + 1)}`} /></div>)}</div>
 {(draft.files ?? []).map((f, i) => <p key={i}>📄 {f.name} · {toFa(Math.ceil(f.size / 1024))} کیلوبایت</p>)}
 <ProjectPicker passphrase={passphrase} value={project} onChange={setProject} />
 <div className="field"><label htmlFor="share-caption">شرح سند</label><textarea id="share-caption" className="textarea" value={caption} onChange={e => setCaption(e.target.value)} /></div>
 <p>نوع ثبت: ثبت سریع</p><div className="actions"><button className="btn-primary" type="button" disabled={busy || !project} onClick={() => { if (!project) return; rememberProject(project.id); onSend({ ...draft, caption, projectId: project.id, projectName: project.name }); }}>ارسال</button><button className="btn-ghost" type="button" disabled={busy} onClick={onCancel}>انصراف</button></div></div></div>;
}
