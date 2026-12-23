/* globals describe, it */
const {
	getShortcutFromKeyEvent,
	formatShortcut,
} = require('../src/renderer/lib/keyboard-shortcut');

const keyEvent = (code, modifiers = {}) => ({
	code,
	metaKey: false,
	ctrlKey: false,
	altKey: false,
	shiftKey: false,
	...modifiers,
});

describe('getShortcutFromKeyEvent()', function () {
	it('combines modifiers and a letter', function () {
		expect(
			getShortcutFromKeyEvent(keyEvent('KeyG', { ctrlKey: true, altKey: true }))
		).toEqual({ accelerator: 'Control+Alt+G' });
	});

	it('orders modifiers like macOS menus', function () {
		expect(
			getShortcutFromKeyEvent(
				keyEvent('KeyN', {
					metaKey: true,
					shiftKey: true,
					altKey: true,
					ctrlKey: true,
				})
			)
		).toEqual({ accelerator: 'Control+Alt+Shift+Command+N' });
	});

	it('uses the physical key so Option does not change it', function () {
		// Option+G types "©", but the shortcut should still be G.
		expect(getShortcutFromKeyEvent(keyEvent('KeyG', { altKey: true }))).toEqual(
			{ accelerator: 'Alt+G' }
		);
	});

	it('supports digits, function keys, and named keys', function () {
		expect(
			getShortcutFromKeyEvent(keyEvent('Digit1', { metaKey: true }))
		).toEqual({ accelerator: 'Command+1' });
		expect(getShortcutFromKeyEvent(keyEvent('F12', { ctrlKey: true }))).toEqual(
			{ accelerator: 'Control+F12' }
		);
		expect(
			getShortcutFromKeyEvent(keyEvent('Space', { ctrlKey: true }))
		).toEqual({ accelerator: 'Control+Space' });
		expect(
			getShortcutFromKeyEvent(keyEvent('Period', { metaKey: true }))
		).toEqual({ accelerator: 'Command+.' });
	});

	it('waits for a key when only a modifier is pressed', function () {
		expect(
			getShortcutFromKeyEvent(keyEvent('ControlLeft', { ctrlKey: true }))
		).toEqual({ error: 'modifier-only' });
	});

	it('requires Command, Control, or Option', function () {
		expect(getShortcutFromKeyEvent(keyEvent('KeyG'))).toEqual({
			error: 'needs-modifier',
		});
		expect(
			getShortcutFromKeyEvent(keyEvent('KeyG', { shiftKey: true }))
		).toEqual({ error: 'needs-modifier' });
	});

	it('rejects keys that cannot be used', function () {
		expect(
			getShortcutFromKeyEvent(keyEvent('IntlBackslash', { ctrlKey: true }))
		).toEqual({ error: 'unsupported-key' });
	});
});

describe('formatShortcut()', function () {
	it('shows modifiers as symbols', function () {
		expect(formatShortcut('Control+Alt+Shift+Command+G')).toBe('⌃⌥⇧⌘G');
	});

	it('shows named keys as symbols', function () {
		expect(formatShortcut('Command+Up')).toBe('⌘↑');
		expect(formatShortcut('Control+Space')).toBe('⌃Space');
	});
});
