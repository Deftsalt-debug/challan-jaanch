'use client';

import { type ReactNode, useEffect, useRef } from 'react';
import { Icon } from './Icon';
import { cx } from './ui';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  placement?: 'drawer' | 'sheet' | 'center' | 'wide';
  children: ReactNode;
}

export function Modal({ open, onClose, labelledBy, placement = 'center', children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    const trigger = document.activeElement;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      className={cx('modal', 'modal-' + placement)}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {open && children}
    </dialog>
  );
}

export function DialogHeader({
  title,
  id,
  onClose,
  closeLabel,
}: {
  title: string;
  id: string;
  onClose: () => void;
  closeLabel: string;
}) {
  return (
    <header className="dialog-head">
      <h2 className="h2" id={id}>
        {title}
      </h2>
      <button className="icon-button" aria-label={closeLabel} data-autofocus onClick={onClose}>
        <Icon name="close" size={22} />
      </button>
    </header>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onCancel} labelledBy="confirm-dialog-title">
      <section className="dialog-body">
        <h2 id="confirm-dialog-title" className="h2">
          {title}
        </h2>
        <p className="body-copy mt-3">{body}</p>
        <div className="actions mt-6">
          <button type="button" data-autofocus onClick={onCancel} className="btn secondary">
            {cancelLabel}
          </button>
          <button type="button" onClick={onConfirm} className="btn danger">
            {confirmLabel}
          </button>
        </div>
      </section>
    </Modal>
  );
}
