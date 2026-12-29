import { useEffect, useRef, useState } from 'react';

/** A button that opens a small panel. Closes on outside tap, Escape or choice. */
export default function Menu({ label, trigger, onOpen, children }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => { if (!root.current.contains(event.target)) setOpen(false); };
    const onKey = (event) => {
      if (event.key === 'Escape') { setOpen(false); button.current.focus(); }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open) onOpen?.();
    setOpen(!open);
  };

  return (
    <div className="menu" ref={root}>
      <button ref={button} type="button" className="icon-btn" aria-label={label} aria-expanded={open} onClick={toggle}>
        {trigger}
      </button>
      {open && <div className="menu-panel" onClick={(event) => { if (event.target.closest('a, button')) setOpen(false); }}>{children}</div>}
    </div>
  );
}
