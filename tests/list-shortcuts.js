/* globals describe, it, document */
const {
	getListCommand,
	moveSelection,
	getSelectionAfterLeaving,
} = require('../src/renderer/lib/list-shortcuts');

const keyEvent = (key, options = {}) => ({
	key,
	metaKey: false,
	ctrlKey: false,
	altKey: false,
	target: document.body,
	...options,
});

describe('getListCommand()', function () {
	it('maps keys to commands', function () {
		expect(getListCommand(keyEvent('j'))).toBe('next');
		expect(getListCommand(keyEvent('ArrowDown'))).toBe('next');
		expect(getListCommand(keyEvent('k'))).toBe('previous');
		expect(getListCommand(keyEvent('Enter'))).toBe('open');
		expect(getListCommand(keyEvent('e'))).toBe('mark-read');
		expect(getListCommand(keyEvent('s'))).toBe('snooze');
		expect(getListCommand(keyEvent('/'))).toBe('search');
		expect(getListCommand(keyEvent('Escape'))).toBe('escape');
	});

	it('ignores other keys', function () {
		expect(getListCommand(keyEvent('x'))).toBeUndefined();
		expect(getListCommand(keyEvent('J'))).toBeUndefined();
	});

	it('ignores keys pressed with a modifier', function () {
		expect(getListCommand(keyEvent('j', { metaKey: true }))).toBeUndefined();
		expect(getListCommand(keyEvent('e', { ctrlKey: true }))).toBeUndefined();
		expect(getListCommand(keyEvent('k', { altKey: true }))).toBeUndefined();
	});

	it('ignores typing in a field', function () {
		const input = document.createElement('input');
		expect(getListCommand(keyEvent('j', { target: input }))).toBeUndefined();
		expect(
			getListCommand(keyEvent('Escape', { target: input }))
		).toBeUndefined();
	});

	it('leaves Enter on a focused button to the button', function () {
		const button = document.createElement('button');
		expect(
			getListCommand(keyEvent('Enter', { target: button }))
		).toBeUndefined();
		expect(getListCommand(keyEvent('j', { target: button }))).toBe('next');
	});
});

describe('moveSelection()', function () {
	const ids = ['a', 'b', 'c'];

	it('starts at the first note', function () {
		expect(moveSelection(ids, undefined, 1)).toBe('a');
		expect(moveSelection(ids, undefined, -1)).toBe('a');
	});

	it('starts at the first note if the selected note is gone', function () {
		expect(moveSelection(ids, 'gone', 1)).toBe('a');
	});

	it('moves in either direction', function () {
		expect(moveSelection(ids, 'b', 1)).toBe('c');
		expect(moveSelection(ids, 'b', -1)).toBe('a');
	});

	it('stops at the ends', function () {
		expect(moveSelection(ids, 'c', 1)).toBe('c');
		expect(moveSelection(ids, 'a', -1)).toBe('a');
	});

	it('selects nothing in an empty list', function () {
		expect(moveSelection([], undefined, 1)).toBeUndefined();
	});
});

describe('getSelectionAfterLeaving()', function () {
	it('selects the next note', function () {
		expect(getSelectionAfterLeaving(['a', 'b', 'c'], 'b')).toBe('c');
	});

	it('selects the previous note if the note was last', function () {
		expect(getSelectionAfterLeaving(['a', 'b', 'c'], 'c')).toBe('b');
	});

	it('selects nothing if the note was the only one', function () {
		expect(getSelectionAfterLeaving(['a'], 'a')).toBeUndefined();
	});
});
