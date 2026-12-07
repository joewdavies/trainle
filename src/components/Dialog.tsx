import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { useText } from '../i18n';

type Props = {
  title: string;
  onClose: () => void;
  children: ComponentChildren;
};

/** A native modal dialog: focus is trapped and Escape closes it. */
export function Dialog({ title, onClose, children }: Props) {
  const { t } = useText();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current!.open) ref.current!.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <div class="dialog-body">
        <header>
          <h2 id="dialog-title">{title}</h2>
          <button
            type="button"
            class="icon"
            aria-label={t.close}
            onClick={onClose}
          >
            ✕
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
