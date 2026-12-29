import { Download, FileText, Trash2, Upload, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useConfirm } from '../../components/Confirm';
import { Field } from '../../components/Fields';
import { Card, Row } from '../../components/Layouts';
import { Button, ErrorText, Loaded } from '../../components/Status';
import { deleteMaterial, downloadMaterial, listMaterials, uploadMaterial } from '../../lib/api';
import { formatSize } from '../../lib/format';
import { useAction } from '../../lib/useAction';
import { refresh, useLoad } from '../../lib/useLoad';

const MAX_MB = 20;

export default function Materials({ courseId, canEdit }) {
  const confirm = useConfirm();
  const [adding, setAdding] = useState(false);
  const items = useLoad(['materials', courseId], () => listMaterials(courseId), { saved: true });
  const open = useAction(downloadMaterial);
  const remove = useAction(async (item) => {
    if (!(await confirm({ title: `Delete "${item.title}"?`, text: 'The file is removed for everyone.', action: 'Delete' }))) return;
    await deleteMaterial(item.id);
    refresh('materials', courseId);
  });

  return (
    <Card
      title="Slides and files" icon={FileText}
      action={canEdit && <Button kind="quiet" small icon={adding ? X : Upload} onClick={() => setAdding(!adding)}>{adding ? 'Close' : 'Add file'}</Button>}
    >
      {adding && <UploadForm courseId={courseId} onDone={() => setAdding(false)} />}
      <ErrorText>{open.error || remove.error}</ErrorText>
      <Loaded result={items} empty="No files yet.">
        <div className="list">
          {items.data?.map((item) => (
            <Row key={item.id} title={item.title} detail={`${item.kind.toUpperCase()} · ${formatSize(item.size)}`}>
              <Button kind="quiet" small icon={Download} disabled={open.busy} aria-label={`Download ${item.title}`} onClick={() => open.run(item)} />
              {canEdit && <Button kind="quiet" small icon={Trash2} aria-label={`Delete ${item.title}`} onClick={() => remove.run(item)} />}
            </Row>
          ))}
        </div>
      </Loaded>
    </Card>
  );
}

function UploadForm({ courseId, onDone }) {
  const [title, setTitle] = useState('');
  const upload = useAction(async (event) => {
    event.preventDefault();
    const file = event.currentTarget.elements.file.files[0];
    if (file.size > MAX_MB * 1024 * 1024) throw new Error(`Files can be up to ${MAX_MB} MB.`);
    await uploadMaterial({ courseId, title, file });
    toast.success('File uploaded');
    refresh('materials', courseId);
    onDone();
  });

  return (
    <form className="form inset" onSubmit={upload.run}>
      <Field label="Title" required autoFocus maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />
      <Field label={`PDF or PowerPoint, up to ${MAX_MB} MB`} name="file" type="file" accept=".pdf,.pptx" required />
      <ErrorText>{upload.error}</ErrorText>
      <Button type="submit" icon={Upload} busy={upload.busy}>Upload</Button>
    </form>
  );
}
