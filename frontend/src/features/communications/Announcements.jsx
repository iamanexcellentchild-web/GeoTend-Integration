import { useCallback, useEffect, useState } from 'react';
import { ErrorText, Loaded, Notice } from '../../components/Status';
import { createAnnouncement, deleteAnnouncement, listAnnouncements } from '../../lib/api';
import * as store from '../../lib/offlineStore';
import { useOnline } from '../../lib/OfflineProvider';
import { useAction } from '../../lib/useAction';
import { useLoad } from '../../lib/useLoad';

export default function Announcements({ courseId, canEdit }) {
  const items = useLoad(() => listAnnouncements(courseId), [courseId], { cacheKey: `announcements:${courseId}` });
  const remove = useAction(async (item) => {
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    await deleteAnnouncement(item.id);
    items.reload();
  });

  return (
    <section className="card">
      <h3>Announcements</h3>
      {canEdit && <Composer courseId={courseId} onPublished={items.reload} />}
      <ErrorText>{remove.error}</ErrorText>
      <Loaded result={items} empty="No announcements yet.">
        <div className="list">
          {items.data?.map((item) => (
            <article className="list-item" key={item.id}>
              <div>
                <strong>{item.title}</strong>
                {item.body && <p className="body-text">{item.body}</p>}
                <span className="muted">{item.author_name} · {new Date(item.created_at).toLocaleString()}</span>
              </div>
              {canEdit && (
                <button className="btn small secondary" type="button" onClick={() => remove.run(item)}>Delete</button>
              )}
            </article>
          ))}
        </div>
      </Loaded>
    </section>
  );
}

function Composer({ courseId, onPublished }) {
  const online = useOnline();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [notice, setNotice] = useState('');
  const [queue, setQueue] = useState(store.getQueue);
  const waiting = queue.filter((item) => item.course_id === courseId);

  const sync = useCallback(async () => {
    const sent = await store.syncQueue(createAnnouncement);
    setQueue(store.getQueue());
    if (sent) {
      setNotice(`${sent} saved announcement${sent > 1 ? 's' : ''} published.`);
      onPublished();
    }
  }, [onPublished]);

  useEffect(() => {
    if (online) sync();
  }, [online, sync]);

  const publish = useAction(async (event) => {
    event.preventDefault();
    setNotice('');
    const announcement = { course_id: courseId, title, body };
    try {
      await createAnnouncement(announcement);
      setNotice('Published.');
      onPublished();
    } catch (error) {
      if (!error.isNetwork) throw error;
      if (!store.enqueue(announcement)) throw new Error('You are offline and this could not be saved. Keep the text and try again.');
      setQueue(store.getQueue());
      setNotice('You are offline. This will be published when you reconnect.');
    }
    setTitle('');
    setBody('');
  });

  const discard = (key) => {
    store.dequeue(key);
    setQueue(store.getQueue());
  };

  return (
    <form className="form composer" onSubmit={publish.run}>
      <label>Title<input required maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label>Message<textarea rows="4" maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} /></label>
      <ErrorText>{publish.error}</ErrorText>
      <Notice>{notice}</Notice>
      {waiting.map((item) => (
        <div className="list-item" key={item.key}>
          <span><strong>{item.title}</strong><br /><span className="muted">{item.error ?? 'Waiting to publish'}</span></span>
          <button className="btn small secondary" type="button" onClick={() => discard(item.key)}>Discard</button>
        </div>
      ))}
      <button className="btn primary" type="submit" disabled={publish.busy}>Publish</button>
    </form>
  );
}
