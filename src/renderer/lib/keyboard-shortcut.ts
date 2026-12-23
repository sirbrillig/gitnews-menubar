/**
 * Helpers for the global shortcut that shows and hides the app. Shortcuts are
 * stored as Electron accelerators, eg: "Control+Alt+G".
 */

type ShortcutKeyEvent = Pick<
	KeyboardEvent,
	'code' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'
>;

export type ShortcutResult =
	| { accelerator: string }
	| { error: 'modifier-only' | 'needs-modifier' | 'unsupported-key' };

const NAMED_KEYS: Record<string, string> = {
	Space: 'Space',
	Enter: 'Return',
	Tab: 'Tab',
	Backspace: 'Backspace',
	Delete: 'Delete',
	ArrowUp: 'Up',
	ArrowDown: 'Down',
	ArrowLeft: 'Left',
	ArrowRight: 'Right',
	Home: 'Home',
	End: 'End',
	PageUp: 'PageUp',
	PageDown: 'PageDown',
	Minus: '-',
	Equal: '=',
	BracketLeft: '[',
	BracketRight: ']',
	Backslash: '\\',
	Semicolon: ';',
	Quote: "'",
	Comma: ',',
	Period: '.',
	Slash: '/',
	Backquote: '`',
};

const MODIFIER_CODES = [
	'MetaLeft',
	'MetaRight',
	'ControlLeft',
	'ControlRight',
	'AltLeft',
	'AltRight',
	'ShiftLeft',
	'ShiftRight',
	'CapsLock',
];

/**
 * Return the Electron accelerator for a key press, using the physical key so
 * that Option doesn't turn letters into symbols.
 */
function getAcceleratorKey(code: string): string | undefined {
	const letter = /^Key([A-Z])$/.exec(code);
	if (letter) {
		return letter[1];
	}
	const digit = /^Digit([0-9])$/.exec(code);
	if (digit) {
		return digit[1];
	}
	if (/^F([1-9]|1[0-9]|2[0-4])$/.test(code)) {
		return code;
	}
	return NAMED_KEYS[code];
}

/**
 * Turn a key press into an accelerator for the global shortcut. A global
 * shortcut needs Command, Control, or Option so that it doesn't take over
 * normal typing in other apps.
 */
export function getShortcutFromKeyEvent(
	event: ShortcutKeyEvent
): ShortcutResult {
	if (MODIFIER_CODES.includes(event.code)) {
		return { error: 'modifier-only' };
	}
	if (!event.metaKey && !event.ctrlKey && !event.altKey) {
		return { error: 'needs-modifier' };
	}
	const key = getAcceleratorKey(event.code);
	if (!key) {
		return { error: 'unsupported-key' };
	}
	const parts = [
		event.ctrlKey && 'Control',
		event.altKey && 'Alt',
		event.shiftKey && 'Shift',
		event.metaKey && 'Command',
		key,
	].filter(Boolean);
	return { accelerator: parts.join('+') };
}

const MODIFIER_SYMBOLS: Record<string, string> = {
	Control: '⌃',
	Alt: '⌥',
	Shift: '⇧',
	Command: '⌘',
};

const KEY_SYMBOLS: Record<string, string> = {
	Space: 'Space',
	Return: '↩',
	Tab: '⇥',
	Backspace: '⌫',
	Delete: '⌦',
	Up: '↑',
	Down: '↓',
	Left: '←',
	Right: '→',
};

/**
 * Show an accelerator the way macOS menus do, eg: "⌃⌥G".
 */
export function formatShortcut(accelerator: string): string {
	return accelerator
		.split('+')
		.map((part) => MODIFIER_SYMBOLS[part] ?? KEY_SYMBOLS[part] ?? part)
		.join('');
}
