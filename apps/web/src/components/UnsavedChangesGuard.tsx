import { useEffect, useCallback } from 'react';
import { useBlocker } from 'react-router-dom';
import { ConfirmDialog } from '@/components/ui/dialog';

export function UnsavedChangesGuard({ isDirty }: { isDirty: boolean }) {
  const blocker = useBlocker(isDirty);
  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);
  const cancel = useCallback(() => blocker.reset?.(), [blocker]);
  return (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      title="Discard unsaved changes?"
      description="You have unsaved changes. If you leave now, your changes will be lost."
      confirmLabel="Discard changes"
      cancelLabel="Keep editing"
      onCancel={cancel}
      onConfirm={() => blocker.proceed?.()}
      tone="danger"
    />
  );
}
