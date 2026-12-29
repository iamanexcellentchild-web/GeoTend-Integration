import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Button } from './Status';

const ConfirmContext = createContext(null);

/** `const ok = await confirm({ title, text, action })` */
export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }) {
  const dialog = useRef(null);
  const answer = useRef(null);
  const [question, setQuestion] = useState({});

  const confirm = useCallback((next) => {
    setQuestion(next);
    dialog.current.returnValue = '';
    dialog.current.showModal();
    return new Promise((resolve) => { answer.current = resolve; });
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <dialog
        ref={dialog} className="dialog" aria-labelledby="confirm-title"
        onClose={() => answer.current?.(dialog.current.returnValue === 'yes')}
      >
        <form method="dialog">
          <h2 id="confirm-title">{question.title}</h2>
          <p className="muted">{question.text}</p>
          <div className="actions end">
            <Button type="submit" kind="secondary" value="no" autoFocus>Cancel</Button>
            <Button type="submit" kind="danger" value="yes">{question.action}</Button>
          </div>
        </form>
      </dialog>
    </ConfirmContext.Provider>
  );
}
