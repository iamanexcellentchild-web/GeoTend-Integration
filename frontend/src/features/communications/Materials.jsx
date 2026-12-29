import { useState } from 'react';
import { ErrorText, Loaded } from '../../components/Status';
import { deleteMaterial, downloadMaterial, listMaterials, uploadMaterial } from '../../lib/api';
import { useAction } from '../../lib/useAction';
import { useLoad } from '../../lib/useLoad';

const MAX_MB = 20;
const fileSize = (bytes) => (bytes < 1024 * 1024
  ? `${Math.max(1, Math.round(bytes / 1024))} KB`
  : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

export default function Materials({ courseId, canEdit }) {
  const items = useLoad(() => listMaterials(courseId), [courseId], { cacheKey: `materials:${courseId}` });
  const [title, setTitle] = useState('');

  const upload = useAction(async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const file = form.elements.file.files[0];
    if (file.size > MAX_MB * 1024 * 1024) throw new Error(`Files can be up to ${MAX_MB} MB.`);
    await uploadMaterial({ courseId, title, file });
    setTitle('');
    form.reset();
    items.reload();
  });
  const open = useAction(downloadMaterial);
  const remove = useAction(async (item) => {
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    await deleteMaterial(item.id);
    items.reload();
  });

  return (
    <section className="card">
      <h3>Slides and files</h3>
      {canEdit && (
        <form className="form composer" onSubmit={upload.run}>
          <label>Title<input required maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
          <label>PDF or PowerPoint, up to {MAX_MB} MB<input name="file" type="file" accept=".pdf,.pptx" required /></label>
          <ErrorText>{upload.error}</ErrorText>
          <button className="btn primary" type="submit" disabled={upload.busy}>{upload.busy ? 'Uploading…' : 'Upload'}</button>
        </form>
      )}
      <ErrorText>{open.error || remove.error}</ErrorText>
      <Loaded result={items} empty="No files yet.">
        <div className="list">
          {items.data?.map((item) => (
            <div className="list-item" key={item.id}>
              <span>
                <strong>{item.title}</strong><br />
                <span className="muted">{item.kind.toUpperCase()} · {fileSize(item.size)}</span>
              </span>
              <span className="btn-group">
                <button className="btn small primary" type="button" disabled={open.busy} onClick={() => open.run(item)}>Download</button>
                {canEdit && <button className="btn small secondary" type="button" onClick={() => remove.run(item)}>Delete</button>}
              </span>
            </div>
          ))}
        </div>
      </Loaded>
    </section>
  );
}
