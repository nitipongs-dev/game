import { useEffect, useEffectEvent, useRef } from 'react';
import { useLanguage } from '../text/index.ts';

interface Props {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** A panel above the current screen. The rest of the screen waits until it is closed. */
export function Sheet({ title, onClose, children }: Props) {
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useEffectEvent(onClose);

  useEffect(() => {
    const element = dialog.current!;
    // The browser can close it too, with the Escape key or the back button of an Android phone.
    const onClosed = () => {
      if (!element.open) close();
    };
    element.addEventListener('close', onClosed);
    element.showModal();
    return () => {
      element.removeEventListener('close', onClosed);
      element.close();
    };
  }, []);

  return (
    <dialog ref={dialog} className="sheet" aria-label={title}>
      <header className="sheet-head">
        <h2>{title}</h2>
        <button type="button" className="round-button" aria-label={t.close} onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </header>
      {children}
    </dialog>
  );
}
