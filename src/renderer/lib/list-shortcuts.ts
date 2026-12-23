/**
 * Keyboard shortcuts for moving through and acting on the notification list.
 */

export type ListCommand =
	| 'next'
	| 'previous'
	| 'open'
	| 'mark-read'
	| 'mark-unread'
	| 'snooze'
	| 'actions'
	| 'preview'
	| 'search'
	| 'escape';

/**
 * The actions that a selected note can perform for a shortcut.
 */
export interface NoteCommands {
	open: () => void;
	/**
	 * Returns false if the note was already read.
	 */
	markRead: () => boolean;
	markUnread: () => void;
	showSnoozeMenu: () => void;
	showActionsMenu: () => void;
	togglePreview: () => void;
}

const COMMANDS_BY_KEY: Record<string, ListCommand> = {
	j: 'next',
	ArrowDown: 'next',
	k: 'previous',
	ArrowUp: 'previous',
	Enter: 'open',
	o: 'open',
	e: 'mark-read',
	u: 'mark-unread',
	s: 'snooze',
	m: 'actions',
	p: 'preview',
	'/': 'search',
	Escape: 'escape',
};

/**
 * The shortcuts as they are described to the user.
 */
export const LIST_SHORTCUTS: Array<{ keys: string[]; description: string }> = [
	{ keys: ['j', '↓'], description: 'Next note' },
	{ keys: ['k', '↑'], description: 'Previous note' },
	{ keys: ['o', '↩'], description: 'Open' },
	{ keys: ['e'], description: 'Mark read' },
	{ keys: ['u'], description: 'Mark unread' },
	{ keys: ['s'], description: 'Snooze' },
	{ keys: ['m'], description: 'More actions' },
	{ keys: ['p'], description: 'Show or hide the preview' },
	{ keys: ['/'], description: 'Search' },
	{ keys: ['esc'], description: 'Deselect, or cancel a confirmation' },
];

type ShortcutKeyEvent = Pick<
	KeyboardEvent,
	'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'target'
>;

function isTypingTarget(target: EventTarget | null): boolean {
	return (
		target instanceof Element &&
		Boolean(target.closest('input, textarea, select, [contenteditable]'))
	);
}

function isActivatableTarget(target: EventTarget | null): boolean {
	return target instanceof Element && Boolean(target.closest('button, a'));
}

/**
 * Return the list command for a key press, or undefined if the key press
 * should be left alone: typing in a field, using a modifier (like Command for
 * multi-select), or pressing Enter on a focused button.
 */
export function getListCommand(
	event: ShortcutKeyEvent
): ListCommand | undefined {
	if (event.metaKey || event.ctrlKey || event.altKey) {
		return undefined;
	}
	if (isTypingTarget(event.target)) {
		return undefined;
	}
	if (event.key === 'Enter' && isActivatableTarget(event.target)) {
		return undefined;
	}
	return COMMANDS_BY_KEY[event.key];
}

/**
 * Return the note to select after moving by `direction` from the selected
 * note. With nothing selected, start from the first note.
 */
export function moveSelection(
	noteIds: string[],
	selectedId: string | undefined,
	direction: 1 | -1
): string | undefined {
	if (noteIds.length === 0) {
		return undefined;
	}
	const index = selectedId ? noteIds.indexOf(selectedId) : -1;
	if (index === -1) {
		return noteIds[0];
	}
	const nextIndex = Math.min(
		noteIds.length - 1,
		Math.max(0, index + direction)
	);
	return noteIds[nextIndex];
}

/**
 * Return the note to select once the selected note leaves its place in the
 * list: the one after it, or the one before it if it was last.
 */
export function getSelectionAfterLeaving(
	noteIds: string[],
	selectedId: string
): string | undefined {
	const index = noteIds.indexOf(selectedId);
	if (index === -1) {
		return undefined;
	}
	return noteIds[index + 1] ?? noteIds[index - 1];
}
