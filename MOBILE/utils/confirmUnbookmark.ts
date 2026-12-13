import { showDialog } from '@/components/Dialog';

// Asks before a bookmark is removed (Dr. Lee's request). Adding a bookmark stays instant.
// Notes are kept either way, and the message says so when the term has one.
export const confirmUnbookmark = (onConfirm: () => void, options?: { term?: string; hasNote?: boolean }) => {
  const term = options?.term?.trim();
  const lines = [
    term ? `"${term}" will be removed from your bookmarks.` : 'This term will be removed from your bookmarks.',
    options?.hasNote ? 'Your note on it will be kept.' : '',
  ].filter(Boolean);
  showDialog({
    title: 'Are you sure you want to unbookmark?',
    message: lines.join('\n'),
    tone: 'danger',
    icon: 'bookmark-remove-outline',
    cancelText: 'Cancel',
    confirmText: 'Unbookmark',
    onConfirm,
  });
};
