import { Megaphone, Plus, Send, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useConfirm } from '../../components/Confirm';
import { Field } from '../../components/Fields';
import { Card, Row } from '../../components/Layouts';
import { Button, ErrorText, Loaded } from '../../components/Status';
import { createAnnouncement, deleteAnnouncement, listAnnouncements } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import * as store from '../../lib/offlineStore';
import { useAction } from '../../lib/useAction';
import { refresh, useLoad } from '../../lib/useLoad';
import { useOnline } from '../../lib/useOnline';

export default function Announcements({ courseId, canEdit }) {
  const confirm = useConfirm();
  const [writing, setWriting] = useState(false);
  const items = useLoad(['announcements', courseId], () => listAnnouncements(courseId), { saved: true });
  const remove = useAction(async (item) => {
    if (!(await confirm({ title: `Delete "${item.title}"?`, text: 'Students will no longer see it.', action: 'Delete' }))) return;
    await deleteAnnouncement(item.id);
    refresh('announcements');
  });

  return (
    <Card
      title="Announcements" icon={Megaphone}
      action={canEdit && <Button kind="quiet" small icon={writing ? X : Plus} onClick={() => setWriting(!writing)}>{writing ? 'Close' : 'New post'}</Button>}
    >
      {canEdit && <Outbox courseId={courseId} writing={writing} onDone={() => setWriting(false)} />}
      <ErrorText>{remove.error}</ErrorText>
      <Loaded result={items} empty="No announcements yet.">
        <div className="list">
          {items.data?.map((item) => (
            <article className="row" key={item.id}>
              <div className="row-text">
                <strong>{item.title}</strong>
                {item.body && <p className="body-text">{item.body}</p>}
                <small>{item.author_name} · {formatDateTime(item.created_at)}</small>
              </div>
              {canEdit && <Button kind="quiet" small icon={Trash2} aria-label={`Delete ${item.title}`} onClick={() => remove.run(item)} />}
            </article>
          ))}
        </div>
      </Loaded>
    </Card>
  );
}

/** Publishes announcements, and holds any written offline until there is a connection. */
function Outbox({ courseId, writing, onDone }) {
  const online = useOnline();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [queue, setQueue] = useState(store.getQueue);

  const sync = useCallback(async () => {
    const sent = await store.syncQueue(createAnnouncement);
    setQueue(store.getQueue());
    if (sent) {
      toast.success(`${sent} saved announcement${sent > 1 ? 's' : ''} published`);
      refresh('announcements');
    }
  }, []);

  useEffect(() => {
    if (online) sync();
  }, [online, sync]);

  const publish = useAction(async (event) => {
    event.preventDefault();
    const announcement = { course_id: courseId, title, body };
    try {
      await createAnnouncement(announcement);
      toast.success('Announcement published');
      refresh('announcements');
    } catch (error) {
      if (!error.isNetwork) throw error;
      if (!store.enqueue(announcement)) throw new Error('You are offline and this could not be saved. Keep the text and try again.');
      setQueue(store.getQueue());
      toast.info('You are offline. This will be published when you reconnect.');
    }
    setTitle('');
    setBody('');
    onDone();
  });

  const discard = (key) => {
    store.dequeue(key);
    setQueue(store.getQueue());
  };

  return (
    <>
      {writing && (
        <form className="form inset" onSubmit={publish.run}>
          <Field label="Title" required autoFocus maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />
          <label>Message<textarea rows="4" maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} /></label>
          <ErrorText>{publish.error}</ErrorText>
          <Button type="submit" icon={Send} busy={publish.busy}>Publish</Button>
        </form>
      )}
      {queue.filter((item) => item.course_id === courseId).map((item) => (
        <Row key={item.key} title={item.title} detail={item.error ?? 'Waiting to publish'}>
          <Button kind="secondary" small onClick={() => discard(item.key)}>Discard</Button>
        </Row>
      ))}
    </>
  );
}
