/* globals describe, it, beforeEach, afterEach, jest */
const { createReducer } = require('../src/renderer/lib/reducer');
const {
	secsToMs,
	getLowPriorityOptions,
	getLowPriorityReason,
	getNoteId,
} = require('../src/renderer/lib/helpers');

const reducer = createReducer('');

describe('reducer', function () {
	describe('CLEAR_ERRORS', function () {
		it('empties all errors', function () {
			const action = { type: 'CLEAR_ERRORS' };
			const result = reducer({ errors: ['an error'] }, action);
			expect(result.errors).toEqual([]);
		});
	});

	describe('SET_LOW_PRIORITY_ENABLED', function () {
		it('is disabled by default', function () {
			const result = reducer(undefined, { type: 'UNKNOWN' });
			expect(result.isLowPriorityEnabled).toBe(false);
		});

		it('changes the setting', function () {
			const action = { type: 'SET_LOW_PRIORITY_ENABLED', isEnabled: true };
			const result = reducer({ isLowPriorityEnabled: false }, action);
			expect(result.isLowPriorityEnabled).toBe(true);
		});
	});

	describe('SET_LOW_PRIORITY_WINDOW_HOURS', function () {
		it('is 72 hours by default', function () {
			const result = reducer(undefined, { type: 'UNKNOWN' });
			expect(result.lowPriorityWindowHours).toBe(72);
		});

		it('changes the setting', function () {
			const action = { type: 'SET_LOW_PRIORITY_WINDOW_HOURS', hours: 120 };
			const result = reducer({ lowPriorityWindowHours: 72 }, action);
			expect(result.lowPriorityWindowHours).toBe(120);
		});

		it('ignores invalid values', function () {
			[0, -1, NaN, Infinity].forEach((hours) => {
				const action = { type: 'SET_LOW_PRIORITY_WINDOW_HOURS', hours };
				const result = reducer({ lowPriorityWindowHours: 72 }, action);
				expect(result.lowPriorityWindowHours).toBe(72);
			});
		});
	});

	describe('SET_GROUP_BY_REPO_ENABLED', function () {
		it('is disabled by default', function () {
			const result = reducer(undefined, { type: 'UNKNOWN' });
			expect(result.isGroupByRepoEnabled).toBe(false);
		});

		it('changes the setting', function () {
			const action = { type: 'SET_GROUP_BY_REPO_ENABLED', isEnabled: true };
			const result = reducer({ isGroupByRepoEnabled: false }, action);
			expect(result.isGroupByRepoEnabled).toBe(true);
		});
	});

	describe('SET_REPO_COLLAPSED', function () {
		it('collapses a repo', function () {
			const action = {
				type: 'SET_REPO_COLLAPSED',
				repo: 'owner/b',
				isCollapsed: true,
			};
			const result = reducer({ collapsedRepos: ['owner/a'] }, action);
			expect(result.collapsedRepos).toEqual(['owner/a', 'owner/b']);
		});

		it('does not duplicate an already collapsed repo', function () {
			const action = {
				type: 'SET_REPO_COLLAPSED',
				repo: 'owner/a',
				isCollapsed: true,
			};
			const result = reducer({ collapsedRepos: ['owner/a'] }, action);
			expect(result.collapsedRepos).toEqual(['owner/a']);
		});

		it('expands a repo', function () {
			const action = {
				type: 'SET_REPO_COLLAPSED',
				repo: 'owner/a',
				isCollapsed: false,
			};
			const result = reducer(
				{ collapsedRepos: ['owner/a', 'owner/b'] },
				action
			);
			expect(result.collapsedRepos).toEqual(['owner/b']);
		});

		it('works with state persisted before the setting existed', function () {
			const action = {
				type: 'SET_REPO_COLLAPSED',
				repo: 'owner/a',
				isCollapsed: true,
			};
			const result = reducer({}, action);
			expect(result.collapsedRepos).toEqual(['owner/a']);
		});
	});

	describe('SET_KEYBOARD_SHORTCUTS_ENABLED', function () {
		it('is disabled by default', function () {
			const result = reducer(undefined, { type: 'UNKNOWN' });
			expect(result.isKeyboardShortcutsEnabled).toBe(false);
		});

		it('changes the setting', function () {
			const action = {
				type: 'SET_KEYBOARD_SHORTCUTS_ENABLED',
				isEnabled: true,
			};
			const result = reducer({ isKeyboardShortcutsEnabled: false }, action);
			expect(result.isKeyboardShortcutsEnabled).toBe(true);
		});
	});

	describe('SET_LOW_PRIORITY_COLLAPSED', function () {
		it('is expanded by default', function () {
			const result = reducer(undefined, { type: 'UNKNOWN' });
			expect(result.isLowPriorityCollapsed).toBe(false);
		});

		it('changes the setting', function () {
			const action = { type: 'SET_LOW_PRIORITY_COLLAPSED', isCollapsed: true };
			const result = reducer({ isLowPriorityCollapsed: false }, action);
			expect(result.isLowPriorityCollapsed).toBe(true);
		});
	});

	describe('SET_HIDE_CLOSED', function () {
		it('is disabled by default', function () {
			const result = reducer(undefined, { type: 'UNKNOWN' });
			expect(result.hideClosed).toBe(false);
		});

		it('changes the setting', function () {
			const action = { type: 'SET_HIDE_CLOSED', hideClosed: true };
			const result = reducer({ hideClosed: false }, action);
			expect(result.hideClosed).toBe(true);
		});
	});

	describe('SET_HIDE_LOW_PRIORITY', function () {
		it('is disabled by default', function () {
			const result = reducer(undefined, { type: 'UNKNOWN' });
			expect(result.hideLowPriority).toBe(false);
		});

		it('changes the setting', function () {
			const action = { type: 'SET_HIDE_LOW_PRIORITY', hideLowPriority: true };
			const result = reducer({ hideLowPriority: false }, action);
			expect(result.hideLowPriority).toBe(true);
		});
	});

	describe('SET_DETECTED_MENTIONS_FILTER_ENABLED', function () {
		it('is enabled by default', function () {
			const result = reducer(undefined, { type: 'UNKNOWN' });
			expect(result.isDetectedMentionsFilterEnabled).toBe(true);
		});

		it('changes the setting', function () {
			const action = {
				type: 'SET_DETECTED_MENTIONS_FILTER_ENABLED',
				isEnabled: false,
			};
			const result = reducer({ isDetectedMentionsFilterEnabled: true }, action);
			expect(result.isDetectedMentionsFilterEnabled).toBe(false);
		});
	});

	describe('DISMISS_FEATURE_TIP', function () {
		it('has no dismissed tips by default', function () {
			const result = reducer(undefined, { type: 'UNKNOWN' });
			expect(result.dismissedFeatureTips).toEqual([]);
		});

		it('adds the tip to the dismissed tips', function () {
			const action = { type: 'DISMISS_FEATURE_TIP', tipId: 'low-priority' };
			const result = reducer({}, action);
			expect(result.dismissedFeatureTips).toEqual(['low-priority']);
		});

		it('records when a tip was dismissed', function () {
			const action = { type: 'DISMISS_FEATURE_TIP', tipId: 'low-priority' };
			const result = reducer({}, action);
			expect(typeof result.lastFeatureTipDismissedAt).toBe('number');
		});

		it('does not add a tip twice', function () {
			const action = { type: 'DISMISS_FEATURE_TIP', tipId: 'low-priority' };
			const result = reducer(
				{ dismissedFeatureTips: ['low-priority'] },
				action
			);
			expect(result.dismissedFeatureTips).toEqual(['low-priority']);
		});
	});

	describe('RESET_FEATURE_TIPS', function () {
		it('clears the dismissed tips', function () {
			const result = reducer(
				{
					dismissedFeatureTips: ['low-priority'],
					lastFeatureTipDismissedAt: 1000,
				},
				{ type: 'RESET_FEATURE_TIPS' }
			);
			expect(result.dismissedFeatureTips).toEqual([]);
			expect(result.lastFeatureTipDismissedAt).toBe(false);
		});
	});

	describe('IMPORT_LOW_PRIORITY_PATTERNS', function () {
		it('adds imported patterns to existing ones without duplicates', function () {
			const action = {
				type: 'IMPORT_LOW_PRIORITY_PATTERNS',
				patterns: {
					titlePatterns: { 'owner/repo': ['a', 'b'], 'new/repo': ['c'] },
					commentPatterns: { 'owner/repo': ['d'] },
				},
			};
			const result = reducer(
				{
					lowPriorityTitlePatterns: {
						'owner/repo': ['a'],
						'other/repo': ['e'],
					},
					lowPriorityCommentPatterns: {},
				},
				action
			);
			expect(result.lowPriorityTitlePatterns).toEqual({
				'owner/repo': ['a', 'b'],
				'other/repo': ['e'],
				'new/repo': ['c'],
			});
			expect(result.lowPriorityCommentPatterns).toEqual({
				'owner/repo': ['d'],
			});
		});

		it('handles state with no patterns', function () {
			const action = {
				type: 'IMPORT_LOW_PRIORITY_PATTERNS',
				patterns: {
					titlePatterns: { 'owner/repo': ['a'] },
					commentPatterns: {},
				},
			};
			const result = reducer({}, action);
			expect(result.lowPriorityTitlePatterns).toEqual({ 'owner/repo': ['a'] });
			expect(result.lowPriorityCommentPatterns).toEqual({});
		});
	});

	describe('SET_LOW_PRIORITY_TITLE_PATTERNS', function () {
		it('has no patterns by default', function () {
			const result = reducer(undefined, { type: 'UNKNOWN' });
			expect(result.lowPriorityTitlePatterns).toEqual({});
		});

		it('sets the patterns for a repo using a lowercase name', function () {
			const action = {
				type: 'SET_LOW_PRIORITY_TITLE_PATTERNS',
				repo: ' Owner/Repo ',
				patterns: ['^Bump ', ''],
			};
			const result = reducer({ lowPriorityTitlePatterns: {} }, action);
			expect(result.lowPriorityTitlePatterns).toEqual({
				'owner/repo': ['^Bump '],
			});
		});

		it('does not affect other repos', function () {
			const action = {
				type: 'SET_LOW_PRIORITY_TITLE_PATTERNS',
				repo: 'owner/repo',
				patterns: ['b'],
			};
			const result = reducer(
				{
					lowPriorityTitlePatterns: {
						'owner/repo': ['a'],
						'other/repo': ['c'],
					},
				},
				action
			);
			expect(result.lowPriorityTitlePatterns).toEqual({
				'owner/repo': ['b'],
				'other/repo': ['c'],
			});
		});

		it('removes a repo with no patterns', function () {
			const action = {
				type: 'SET_LOW_PRIORITY_TITLE_PATTERNS',
				repo: 'owner/repo',
				patterns: [],
			};
			const result = reducer(
				{ lowPriorityTitlePatterns: { 'owner/repo': ['a'] } },
				action
			);
			expect(result.lowPriorityTitlePatterns).toEqual({});
		});
	});

	describe('SET_LOW_PRIORITY_COMMENT_PATTERNS', function () {
		it('has no patterns by default', function () {
			const result = reducer(undefined, { type: 'UNKNOWN' });
			expect(result.lowPriorityCommentPatterns).toEqual({});
		});

		it('sets the patterns for a repo using a lowercase name', function () {
			const action = {
				type: 'SET_LOW_PRIORITY_COMMENT_PATTERNS',
				repo: ' Owner/Repo ',
				patterns: ['^Coverage ', ''],
			};
			const result = reducer(
				{
					lowPriorityTitlePatterns: { 'owner/repo': ['a'] },
					lowPriorityCommentPatterns: {},
				},
				action
			);
			expect(result.lowPriorityCommentPatterns).toEqual({
				'owner/repo': ['^Coverage '],
			});
			expect(result.lowPriorityTitlePatterns).toEqual({
				'owner/repo': ['a'],
			});
		});

		it('removes a repo with no patterns', function () {
			const action = {
				type: 'SET_LOW_PRIORITY_COMMENT_PATTERNS',
				repo: 'owner/repo',
				patterns: [],
			};
			const result = reducer(
				{ lowPriorityCommentPatterns: { 'owner/repo': ['a'] } },
				action
			);
			expect(result.lowPriorityCommentPatterns).toEqual({});
		});
	});

	describe('SET_NOTE_PRIORITY', function () {
		const notes = [
			{
				id: 'a1',
				unread: true,
				commentUrl: 'https://example.com/comment/1',
				api: { notification: { reason: 'subscribed' } },
			},
			{ id: 'a2', unread: true },
		];

		it('records the priority with the current reason and comment', function () {
			const action = {
				type: 'SET_NOTE_PRIORITY',
				note: notes[0],
				priority: 'low',
			};
			const result = reducer({ notes }, action);
			expect(result.notes[0].gitnewsPriorityOverride).toEqual({
				priority: 'low',
				reason: 'subscribed',
				commentUrl: 'https://example.com/comment/1',
			});
			expect(result.notes[1].gitnewsPriorityOverride).toBeUndefined();
		});

		it('clears the priority if none is given', function () {
			const prioritized = [
				{ ...notes[0], gitnewsPriorityOverride: { priority: 'normal' } },
			];
			const action = { type: 'SET_NOTE_PRIORITY', note: prioritized[0] };
			const result = reducer({ notes: prioritized }, action);
			expect(result.notes[0].gitnewsPriorityOverride).toBeUndefined();
		});
	});

	describe('REMOVE_NOTE_LOW_PRIORITY', function () {
		const dismissedAt = Date.parse('2026-01-01T00:00:00Z');
		const dismissedNote = {
			id: 'a1',
			unread: true,
			title: 'Add a feature',
			repositoryFullName: 'owner/repo',
			commentUrl: 'https://example.com/comment/2',
			commentExcerpt: 'Looks good',
			updatedAt: '2026-01-01T01:00:00Z',
			api: { notification: { reason: 'subscribed' } },
			gitnewsDismissedAt: dismissedAt,
			gitnewsDismissedReason: 'subscribed',
			gitnewsDismissedCommentUrl: 'https://example.com/comment/1',
		};
		const state = {
			isLowPriorityEnabled: true,
			lowPriorityTitlePatterns: { 'owner/repo': ['^Chore'] },
			lowPriorityCommentPatterns: { 'owner/repo': ['revert this'] },
		};

		it('forgets the dismissal instead of setting a priority if the note is low priority because it was dismissed', function () {
			const action = { type: 'REMOVE_NOTE_LOW_PRIORITY', note: dismissedNote };
			const result = reducer({ ...state, notes: [dismissedNote] }, action);
			expect(result.notes[0].gitnewsDismissedAt).toBeUndefined();
			expect(result.notes[0].gitnewsDismissedReason).toBeUndefined();
			expect(result.notes[0].gitnewsDismissedCommentUrl).toBeUndefined();
			expect(result.notes[0].gitnewsPriorityOverride).toBeUndefined();
		});

		it('forgets the dismissal of a read note', function () {
			const note = { ...dismissedNote, unread: false };
			const action = { type: 'REMOVE_NOTE_LOW_PRIORITY', note };
			const result = reducer({ ...state, notes: [note] }, action);
			expect(result.notes[0].gitnewsDismissedAt).toBeUndefined();
			expect(result.notes[0].gitnewsPriorityOverride).toBeUndefined();
		});

		it('forgets the dismissal of a note manually marked low priority that was also dismissed', function () {
			const note = {
				...dismissedNote,
				gitnewsPriorityOverride: { priority: 'low', reason: 'subscribed' },
			};
			const action = { type: 'REMOVE_NOTE_LOW_PRIORITY', note };
			const result = reducer({ ...state, notes: [note] }, action);
			expect(result.notes[0].gitnewsDismissedAt).toBeUndefined();
			expect(result.notes[0].gitnewsPriorityOverride).toBeUndefined();
		});

		it('sets normal priority if the note is low priority because of a comment pattern', function () {
			const note = {
				...dismissedNote,
				commentExcerpt: 'If you need to revert this pull request',
			};
			const action = { type: 'REMOVE_NOTE_LOW_PRIORITY', note };
			const result = reducer({ ...state, notes: [note] }, action);
			expect(result.notes[0].gitnewsDismissedAt).toBe(dismissedAt);
			expect(result.notes[0].gitnewsPriorityOverride).toEqual({
				priority: 'normal',
				reason: 'subscribed',
				commentUrl: 'https://example.com/comment/2',
			});
		});

		it('sets normal priority if the note is low priority because of a title pattern', function () {
			const note = { ...dismissedNote, title: 'Chore: update deps' };
			const action = { type: 'REMOVE_NOTE_LOW_PRIORITY', note };
			const result = reducer({ ...state, notes: [note] }, action);
			expect(result.notes[0].gitnewsPriorityOverride.priority).toBe('normal');
		});

		it('clears a manual low priority if no automatic rule applies', function () {
			const note = {
				...dismissedNote,
				gitnewsDismissedAt: undefined,
				gitnewsPriorityOverride: { priority: 'low', reason: 'subscribed' },
			};
			const action = { type: 'REMOVE_NOTE_LOW_PRIORITY', note };
			const result = reducer({ ...state, notes: [note] }, action);
			expect(result.notes[0].gitnewsPriorityOverride).toBeUndefined();
		});

		it('lets a later comment that matches a pattern make the note low priority after forgetting the dismissal', function () {
			const action = { type: 'REMOVE_NOTE_LOW_PRIORITY', note: dismissedNote };
			const result = reducer({ ...state, notes: [dismissedNote] }, action);
			const updated = {
				...result.notes[0],
				commentUrl: 'https://example.com/comment/3',
				commentExcerpt: 'If you need to revert this pull request',
				updatedAt: '2026-01-01T02:00:00Z',
			};
			expect(getLowPriorityReason(updated, getLowPriorityOptions(state))).toBe(
				'comment'
			);
		});

		it('leaves other notes alone', function () {
			const other = { ...dismissedNote, id: 'a2' };
			const action = { type: 'REMOVE_NOTE_LOW_PRIORITY', note: dismissedNote };
			const result = reducer(
				{ ...state, notes: [dismissedNote, other] },
				action
			);
			expect(result.notes[1]).toBe(other);
		});
	});

	describe('MARK_ALL_NOTES_SEEN', function () {
		const makeNote = (id, props) => ({
			id,
			gitnewsAccountId: 'acc1',
			api: {},
			unread: true,
			gitnewsSeen: false,
			...props,
		});

		it('marks every note seen', function () {
			const notes = [makeNote('a1'), makeNote('a2', { gitnewsSeen: true })];
			const result = reducer({ notes }, { type: 'MARK_ALL_NOTES_SEEN' });
			expect(result.notes.every((note) => note.gitnewsSeen)).toBe(true);
		});

		it('remembers which unread notes were unseen', function () {
			const notes = [
				makeNote('a1'),
				makeNote('a2', { gitnewsSeen: true }),
				makeNote('a3', { unread: false }),
			];
			const result = reducer({ notes }, { type: 'MARK_ALL_NOTES_SEEN' });
			expect(result.newSinceOpenNoteIds).toEqual([getNoteId(notes[0])]);
		});

		it('forgets the previous unseen notes when opened again', function () {
			const first = reducer(
				{ notes: [makeNote('a1')] },
				{ type: 'MARK_ALL_NOTES_SEEN' }
			);
			const second = reducer(first, { type: 'MARK_ALL_NOTES_SEEN' });
			expect(second.newSinceOpenNoteIds).toEqual([]);
		});
	});

	describe('MARK_NOTE_UNREAD', function () {
		it('clears a manual low priority', function () {
			const notes = [
				{
					id: 'a1',
					unread: false,
					gitnewsPriorityOverride: { priority: 'low' },
				},
			];
			const action = { type: 'MARK_NOTE_UNREAD', note: notes[0] };
			const result = reducer({ notes }, action);
			expect(result.notes[0].gitnewsPriorityOverride).toBeUndefined();
		});

		it('keeps a manual normal priority', function () {
			const notes = [
				{
					id: 'a1',
					unread: false,
					gitnewsPriorityOverride: { priority: 'normal' },
				},
			];
			const action = { type: 'MARK_NOTE_UNREAD', note: notes[0] };
			const result = reducer({ notes }, action);
			expect(result.notes[0].gitnewsPriorityOverride).toEqual({
				priority: 'normal',
			});
		});
	});

	describe('undoing mark read', function () {
		let now = 100000;
		beforeEach(function () {
			now = 100000;
			jest.spyOn(Date, 'now').mockImplementation(() => now);
		});
		afterEach(function () {
			jest.restoreAllMocks();
		});

		const markRead = (state, note, source = 'dismiss') =>
			reducer(state, { type: 'MARK_NOTE_READ', note, source });

		it('remembers the note from before it was dismissed', function () {
			const note = { id: 'a1', unread: true, gitnewsSeen: true };
			const result = markRead({ notes: [note] }, note);
			expect(result.recentlyMarkedRead).toEqual({
				notes: [note],
				markedReadAt: now,
			});
		});

		it('remembers notes marked read without de-prioritizing updates', function () {
			const note = { id: 'a1', unread: true };
			const result = markRead({ notes: [note] }, note, 'dismiss-keep-priority');
			expect(result.recentlyMarkedRead.notes).toEqual([note]);
			expect(result.notes[0].gitnewsDismissedAt).toBeUndefined();
		});

		it('is enabled by default', function () {
			const result = reducer(undefined, { type: 'UNKNOWN' });
			expect(result.isMarkReadUndoEnabled).toBe(true);
		});

		it('does not offer undo when the setting is off', function () {
			const note = { id: 'a1', unread: true };
			const result = markRead(
				{ notes: [note], isMarkReadUndoEnabled: false },
				note
			);
			expect(result.recentlyMarkedRead).toBeUndefined();
		});

		it('forgets the notes when the setting is turned off', function () {
			const note = { id: 'a1', unread: true };
			const state = markRead({ notes: [note] }, note);
			const result = reducer(state, {
				type: 'SET_MARK_READ_UNDO_ENABLED',
				isEnabled: false,
			});
			expect(result.isMarkReadUndoEnabled).toBe(false);
			expect(result.recentlyMarkedRead).toBeUndefined();
		});

		it('does not offer undo for opened notes', function () {
			const note = { id: 'a1', unread: true };
			const result = markRead({ notes: [note] }, note, 'open');
			expect(result.recentlyMarkedRead).toBeUndefined();
		});

		it('adds notes marked read while the notice is showing', function () {
			const notes = [
				{ id: 'a1', unread: true },
				{ id: 'a2', unread: true },
			];
			const first = markRead({ notes }, notes[0]);
			now += 5000;
			const second = markRead(first, notes[1]);
			expect(second.recentlyMarkedRead).toEqual({
				notes: [notes[0], notes[1]],
				markedReadAt: now,
			});
		});

		it('starts over once the notice has expired', function () {
			const notes = [
				{ id: 'a1', unread: true },
				{ id: 'a2', unread: true },
			];
			const first = markRead({ notes }, notes[0]);
			now += 10000;
			const second = markRead(first, notes[1]);
			expect(second.recentlyMarkedRead.notes).toEqual([notes[1]]);
		});

		it('restores the notes as locally unread', function () {
			const notes = [
				{ id: 'a1', unread: true, gitnewsDismissedAt: undefined },
				{ id: 'a2', unread: true },
			];
			let state = markRead({ notes }, notes[0]);
			state = markRead(state, notes[1]);
			const result = reducer(state, { type: 'UNDO_MARK_NOTES_READ' });
			expect(result.notes).toEqual([
				{ ...notes[0], gitnewsMarkedUnread: true },
				{ ...notes[1], gitnewsMarkedUnread: true },
			]);
			expect(result.locallyUnreadNotes).toEqual(notes);
			expect(result.recentlyMarkedRead).toBeUndefined();
		});

		it('restores notes that are no longer returned by GitHub', function () {
			const note = { id: 'a1', unread: true };
			const state = markRead({ notes: [note] }, note);
			const result = reducer(
				{ ...state, notes: [] },
				{ type: 'UNDO_MARK_NOTES_READ' }
			);
			expect(result.notes).toEqual([{ ...note, gitnewsMarkedUnread: true }]);
		});

		it('forgets the notes when the notice is dismissed', function () {
			const note = { id: 'a1', unread: true };
			const state = markRead({ notes: [note] }, note);
			const result = reducer(state, { type: 'DISMISS_MARKED_READ_NOTICE' });
			expect(result.recentlyMarkedRead).toBeUndefined();
			expect(result.notes[0].unread).toBe(false);
		});
	});

	describe('SNOOZE_NOTE', function () {
		it('snoozes the note until the given time and marks it seen', function () {
			const notes = [
				{ id: 'a1', unread: true, gitnewsSeen: false },
				{ id: 'a2', unread: true },
			];
			const action = { type: 'SNOOZE_NOTE', note: notes[0], until: 5000 };
			const result = reducer({ notes }, action);
			expect(result.notes[0].gitnewsSnooze.until).toBe(5000);
			expect(result.notes[0].gitnewsSeen).toBe(true);
			expect(result.notes[1].gitnewsSnooze).toBeUndefined();
		});

		it('snoozes the stored copy of a locally unread note', function () {
			const note = { id: 'a1', unread: false, gitnewsMarkedUnread: true };
			const action = { type: 'SNOOZE_NOTE', note };
			const result = reducer(
				{ notes: [note], locallyUnreadNotes: [note] },
				action
			);
			expect(result.locallyUnreadNotes[0].gitnewsSnooze).toBeDefined();
		});
	});

	describe('UNSNOOZE_NOTE', function () {
		it('ends the snooze', function () {
			const notes = [
				{ id: 'a1', unread: true, gitnewsSnooze: { snoozedAt: 0 } },
			];
			const action = { type: 'UNSNOOZE_NOTE', note: notes[0] };
			const result = reducer({ notes }, action);
			expect(result.notes[0].gitnewsSnooze).toBeUndefined();
		});
	});

	describe('WAKE_SNOOZED_NOTES', function () {
		it('ends snoozes whose time has passed and makes them unseen', function () {
			const notes = [
				{
					id: 'a1',
					unread: true,
					gitnewsSeen: true,
					gitnewsSnooze: { snoozedAt: 0, until: 1000 },
				},
				{
					id: 'a2',
					unread: true,
					gitnewsSeen: true,
					gitnewsSnooze: { snoozedAt: 0, until: 3000 },
				},
				{
					id: 'a3',
					unread: true,
					gitnewsSeen: true,
					gitnewsSnooze: { snoozedAt: 0 },
				},
			];
			const action = { type: 'WAKE_SNOOZED_NOTES', now: 2000 };
			const result = reducer({ notes }, action);
			expect(result.notes[0].gitnewsSnooze).toBeUndefined();
			expect(result.notes[0].gitnewsSeen).toBe(false);
			expect(result.notes[1].gitnewsSnooze.until).toBe(3000);
			expect(result.notes[1].gitnewsSeen).toBe(true);
			expect(result.notes[2].gitnewsSnooze).toBeDefined();
		});

		it('returns the same state when no snooze has ended', function () {
			const state = {
				notes: [
					{
						id: 'a1',
						unread: true,
						gitnewsSnooze: { snoozedAt: 0, until: 3000 },
					},
				],
			};
			const action = { type: 'WAKE_SNOOZED_NOTES', now: 2000 };
			expect(reducer(state, action)).toBe(state);
		});
	});

	describe('SET_SNOOZED_COLLAPSED', function () {
		it('is collapsed by default', function () {
			const result = reducer(undefined, { type: 'UNKNOWN' });
			expect(result.isSnoozedCollapsed).toBe(true);
		});

		it('changes the setting', function () {
			const action = { type: 'SET_SNOOZED_COLLAPSED', isCollapsed: false };
			const result = reducer({ isSnoozedCollapsed: true }, action);
			expect(result.isSnoozedCollapsed).toBe(false);
		});
	});

	describe('MARK_NOTE_READ', function () {
		it('marks the note as read', function () {
			const notes = [
				{ id: 'a1', unread: true, title: 'test note 1' },
				{ id: 'a2', unread: false, title: 'test note 2' },
				{ id: 'a3', unread: true, title: 'test note 3' },
			];
			const action = { type: 'MARK_NOTE_READ', note: notes[0] };
			const result = reducer({ notes }, action);
			expect(result.notes[0].unread).toBe(false);
		});

		it('does not affect other notes', function () {
			const notes = [
				{ id: 'a1', unread: true, title: 'test note 1' },
				{ id: 'a2', unread: false, title: 'test note 2' },
				{ id: 'a3', unread: true, title: 'test note 3' },
			];
			const action = { type: 'MARK_NOTE_READ', note: notes[0] };
			const result = reducer({ notes }, action);
			expect(result.notes[1].unread).toBe(false);
			expect(result.notes[2].unread).toBe(true);
		});

		it('ends a snooze', function () {
			const notes = [
				{ id: 'a1', unread: true, gitnewsSnooze: { snoozedAt: 0 } },
			];
			const action = { type: 'MARK_NOTE_READ', note: notes[0] };
			const result = reducer({ notes }, action);
			expect(result.notes[0].gitnewsSnooze).toBeUndefined();
		});

		it('records dismissal when marked read without opening', function () {
			const notes = [
				{
					id: 'a1',
					unread: true,
					title: 'test note 1',
					api: { notification: { reason: 'subscribed' } },
				},
			];
			const action = {
				type: 'MARK_NOTE_READ',
				note: notes[0],
				source: 'dismiss',
			};
			const result = reducer({ notes }, action);
			expect(result.notes[0].gitnewsDismissedAt).toEqual(expect.any(Number));
			expect(result.notes[0].gitnewsDismissedReason).toBe('subscribed');
		});

		it('clears dismissal when the note is opened', function () {
			const notes = [
				{
					id: 'a1',
					unread: true,
					title: 'test note 1',
					gitnewsDismissedAt: 1000,
					gitnewsDismissedReason: 'subscribed',
					api: { notification: { reason: 'subscribed' } },
				},
			];
			const action = { type: 'MARK_NOTE_READ', note: notes[0] };
			const result = reducer({ notes }, action);
			expect(result.notes[0].gitnewsDismissedAt).toBeUndefined();
			expect(result.notes[0].gitnewsDismissedReason).toBeUndefined();
		});
	});

	describe('NOTES_RETRIEVED', function () {
		const now = '2017-08-23T18:20:00Z';
		let notes = [];

		beforeEach(function () {
			notes = [
				{ id: 'a1', unread: true, title: 'test note 1', updatedAt: now },
				{ id: 'a2', unread: false, title: 'test note 2', updatedAt: now },
				{ id: 'a3', unread: true, title: 'test note 3', updatedAt: now },
			];
		});

		it('disables offline mode', function () {
			const action = { type: 'NOTES_RETRIEVED', notes };
			const result = reducer({ notes: [], offline: true }, action);
			expect(result.offline).toBe(false);
		});

		it('sets lastChecked date', function () {
			const action = { type: 'NOTES_RETRIEVED', notes };
			const result = reducer({ notes: [] }, action);
			expect(result.lastChecked).toBeTruthy();
		});

		it('sets lastSuccessfulCheck date', function () {
			const action = { type: 'NOTES_RETRIEVED', notes };
			const result = reducer({ notes: [] }, action);
			expect(result.lastSuccessfulCheck).toBeTruthy();
		});

		it('resets fetchRetryCount to 0', function () {
			const action = { type: 'NOTES_RETRIEVED', notes };
			const result = reducer({ notes: [], fetchRetryCount: 11 }, action);
			expect(result.fetchRetryCount).toEqual(0);
		});

		it('clears errors', function () {
			const action = { type: 'NOTES_RETRIEVED', notes };
			const result = reducer({ notes: [], errors: ['a1', 'a2'] }, action);
			expect(result.errors).toEqual([]);
		});

		it('changes fetchInterval to the default', function () {
			const action = { type: 'NOTES_RETRIEVED', notes };
			const result = reducer({ notes: [], fetchInterval: 9999 }, action);
			expect(result.fetchInterval).not.toEqual(9999);
		});

		it('saves new notifications', function () {
			const action = { type: 'NOTES_RETRIEVED', notes };
			const result = reducer({ notes: [] }, action);
			expect(result.notes).toHaveLength(3);
		});

		it('removes notifications not in new data', function () {
			const action = { type: 'NOTES_RETRIEVED', notes };
			const result = reducer(
				{ notes: [{ id: 'o1', title: 'test note' }] },
				action
			);
			expect(result.notes.map((note) => note.id)).not.toEqual([
				expect.arrayContaining('o1'),
			]);
		});

		it('preserves `markedUnread` state for existing notifications', function () {
			const action = { type: 'NOTES_RETRIEVED', notes };
			const result = reducer(
				{
					notes: [{ id: 'a1', title: 'test note', gitnewsMarkedUnread: true }],
				},
				action
			);
			expect(
				result.notes.filter((note) => note.gitnewsMarkedUnread)
			).toHaveLength(1);
		});

		it('preserves `seen` state for existing notifications', function () {
			const action = { type: 'NOTES_RETRIEVED', notes };
			const result = reducer(
				{ notes: [{ id: 'a1', title: 'test note', gitnewsSeen: true }] },
				action
			);
			expect(result.notes.filter((note) => note.gitnewsSeen)).toHaveLength(1);
		});

		it('preserves `unread: false` state when notification was marked as read locally', function () {
			const action = { type: 'NOTES_RETRIEVED', notes };
			const result = reducer(
				{
					notes: [
						{
							id: 'a1',
							title: 'test note',
							unread: false,
							updatedAt: now,
							gitnewsSeenAt: Date.now(),
						},
					],
				},
				action
			);
			expect(result.notes[0].unread).toBe(false);
		});

		it('does not preserve `unread: false` when notification updatedAt timestamp changes', function () {
			const olderTime = '2017-08-23T17:20:00Z';
			const newerTime = '2017-08-23T18:20:00Z';
			const action = {
				type: 'NOTES_RETRIEVED',
				notes: [
					{
						id: 'a1',
						unread: true,
						title: 'test note 1',
						updatedAt: newerTime,
					},
				],
			};
			const result = reducer(
				{
					notes: [
						{
							id: 'a1',
							title: 'test note',
							unread: false,
							updatedAt: olderTime,
							gitnewsSeenAt: Date.now(),
						},
					],
				},
				action
			);
			expect(result.notes[0].unread).toBe(true);
		});

		it('replaces `seen` state for existing notifications with updates', function () {
			const longAgo = '2017-08-01T18:20:00Z';
			const action = { type: 'NOTES_RETRIEVED', notes };
			const result = reducer(
				{
					notes: [
						{
							id: 'a1',
							title: 'test note',
							gitnewsSeen: true,
							updatedAt: longAgo,
							gitnewsSeenAt: new Date(longAgo).getTime(),
						},
					],
				},
				action
			);
			expect(result.notes.filter((note) => note.gitnewsSeen)).toHaveLength(0);
		});

		describe('recently opened notes missing from new data', function () {
			const accounts = [{ id: 'acc1' }];
			const hourMs = 60 * 60 * 1000;

			function makeOpenedNote(overrides = {}) {
				return {
					id: 'o1',
					gitnewsAccountId: 'acc1',
					unread: false,
					gitnewsMarkedUnread: false,
					gitnewsOpenedAt: Date.now() - hourMs,
					...overrides,
				};
			}

			function getIds(state) {
				return reducer(state, { type: 'NOTES_RETRIEVED', notes }).notes.map(
					(note) => note.id
				);
			}

			it('keeps a read note opened recently', function () {
				const ids = getIds({ accounts, notes: [makeOpenedNote()] });
				expect(ids).toContain('o1');
			});

			it('keeps a note that was marked unread locally and then opened', function () {
				const note = makeOpenedNote();
				const state = reducer(
					{
						accounts,
						notes: [{ ...note, gitnewsMarkedUnread: true }],
						locallyUnreadNotes: [{ ...note, gitnewsMarkedUnread: true }],
					},
					{ type: 'MARK_NOTE_READ', note }
				);
				expect(getIds(state)).toContain('o1');
			});

			it('drops a read note opened long ago', function () {
				const ids = getIds({
					accounts,
					notes: [
						makeOpenedNote({ gitnewsOpenedAt: Date.now() - 25 * hourMs }),
					],
				});
				expect(ids).not.toContain('o1');
			});

			it('drops a read note that was never opened', function () {
				const ids = getIds({
					accounts,
					notes: [makeOpenedNote({ gitnewsOpenedAt: undefined })],
				});
				expect(ids).not.toContain('o1');
			});

			it('drops a recently opened note that is unread again', function () {
				const ids = getIds({
					accounts,
					notes: [makeOpenedNote({ unread: true })],
				});
				expect(ids).not.toContain('o1');
			});

			it('drops a recently opened note from a removed account', function () {
				const ids = getIds({
					accounts,
					notes: [makeOpenedNote({ gitnewsAccountId: 'acc2' })],
				});
				expect(ids).not.toContain('o1');
			});

			it('does not duplicate a recently opened note returned by GitHub', function () {
				const note = makeOpenedNote({ updatedAt: now });
				const result = reducer(
					{ accounts, notes: [note] },
					{ type: 'NOTES_RETRIEVED', notes: [{ ...note, title: 'fresh' }] }
				);
				expect(result.notes).toHaveLength(1);
				expect(result.notes[0].title).toBe('fresh');
			});
		});
	});

	describe('OFFLINE', function () {
		it('sets offline to true', function () {
			const action = { type: 'OFFLINE' };
			const result = reducer({ offline: false }, action);
			expect(result.offline).toBe(true);
		});

		it('sets lastChecked date', function () {
			const action = { type: 'OFFLINE' };
			const result = reducer({ offline: false }, action);
			expect(result.lastChecked).toBeTruthy();
		});

		it('does not set lastSuccessfulCheck date', function () {
			const action = { type: 'OFFLINE' };
			const result = reducer({ offline: false }, action);
			expect(result.lastSuccessfulCheck).toBeFalsy();
		});

		it('sets fetchInterval to 60 secs', function () {
			const action = { type: 'OFFLINE' };
			const result = reducer({ offline: false, fetchRetryCount: 0 }, action);
			expect(result.fetchInterval).toEqual(secsToMs(60));
		});

		it('increases fetchRetryCount by 1', function () {
			const action = { type: 'OFFLINE' };
			const result = reducer({ offline: false, fetchRetryCount: 4 }, action);
			expect(result.fetchRetryCount).toEqual(5);
		});

		it('sets fetchInterval to 60 seconds multiplied by number of tries', function () {
			const action = { type: 'OFFLINE' };
			const result = reducer({ offline: false, fetchRetryCount: 2 }, action);
			expect(result.fetchInterval).toEqual(secsToMs(180));
		});
	});

	describe('SET_TOKEN_INVALID', function () {
		const accounts = [
			{ id: 'first', name: 'First', isInvalid: false },
			{ id: 'second', name: 'Second', isInvalid: false },
		];

		it('marks the account invalid without changing the account order', function () {
			const action = {
				type: 'SET_TOKEN_INVALID',
				accountId: 'first',
				isInvalid: true,
			};
			const result = reducer({ accounts }, action);
			expect(result.isTokenInvalid).toBe(true);
			expect(result.accounts).toEqual([
				{ id: 'first', name: 'First', isInvalid: true },
				{ id: 'second', name: 'Second', isInvalid: false },
			]);
		});
	});

	describe('SET_ACCOUNTS', function () {
		it('clears the invalid token flag along with each account flag', function () {
			const accounts = [{ id: 'first', name: 'First', isInvalid: true }];
			const action = { type: 'SET_ACCOUNTS', accounts };
			const result = reducer({ accounts, isTokenInvalid: true }, action);
			expect(result.isTokenInvalid).toBe(false);
			expect(result.accounts[0].isInvalid).toBe(false);
		});
	});

	describe('SET_ACCOUNT_MISSING_TOKEN_SCOPES', function () {
		it('is empty by default', function () {
			const result = reducer(undefined, { type: 'UNKNOWN' });
			expect(result.accountsMissingTokenScopes).toEqual({});
		});

		it('sets the missing scopes for the account', function () {
			const action = {
				type: 'SET_ACCOUNT_MISSING_TOKEN_SCOPES',
				accountId: 'first',
				missingScopes: ['repo'],
			};
			const result = reducer(
				{ accountsMissingTokenScopes: { second: [] } },
				action
			);
			expect(result.accountsMissingTokenScopes).toEqual({
				first: ['repo'],
				second: [],
			});
		});

		it('returns the same state if the missing scopes have not changed', function () {
			const state = { accountsMissingTokenScopes: { first: ['repo'] } };
			const action = {
				type: 'SET_ACCOUNT_MISSING_TOKEN_SCOPES',
				accountId: 'first',
				missingScopes: ['repo'],
			};
			expect(reducer(state, action)).toBe(state);
		});
	});

	describe('ADD_CONNECTION_ERROR', function () {
		it('adds the error string to the list of errors', function () {
			const action = { type: 'ADD_CONNECTION_ERROR', error: 'foobar' };
			const result = reducer({ errors: ['barfoo'] }, action);
			expect(result.errors).toEqual(['barfoo', 'foobar']);
		});

		it('sets lastChecked date', function () {
			const action = { type: 'ADD_CONNECTION_ERROR', error: 'foobar' };
			const result = reducer({ errors: ['barfoo'] }, action);
			expect(result.lastChecked).toBeTruthy();
		});
	});
	describe('UNSUBSCRIBE_NOTE', function () {
		const notes = [
			{ id: 'a1', gitnewsAccountId: 'acc', title: 'test note 1' },
			{ id: 'a2', gitnewsAccountId: 'acc', title: 'test note 2' },
		];

		it('removes the note', function () {
			const action = { type: 'UNSUBSCRIBE_NOTE', note: notes[0] };
			const result = reducer({ notes }, action);
			expect(result.notes).toEqual([notes[1]]);
		});

		it('remembers the note as recently unsubscribed', function () {
			const action = { type: 'UNSUBSCRIBE_NOTE', note: notes[0] };
			const result = reducer({ notes }, action);
			expect(result.recentlyUnsubscribed).toHaveLength(1);
			expect(result.recentlyUnsubscribed[0].note).toBe(notes[0]);
			expect(typeof result.recentlyUnsubscribed[0].unsubscribedAt).toBe(
				'number'
			);
		});

		it('does not duplicate a note unsubscribed twice', function () {
			const action = { type: 'UNSUBSCRIBE_NOTE', note: notes[0] };
			const result = reducer(reducer({ notes }, action), action);
			expect(result.recentlyUnsubscribed).toHaveLength(1);
		});
	});

	describe('UNDO_UNSUBSCRIBE_NOTE', function () {
		const note1 = { id: 'a1', gitnewsAccountId: 'acc', unread: false };
		const note2 = { id: 'a2', gitnewsAccountId: 'acc', unread: true };

		it('restores the note and clears its notice', function () {
			let state = reducer(
				{ notes: [note1, note2] },
				{ type: 'UNSUBSCRIBE_NOTE', note: note1 }
			);
			state = reducer(state, { type: 'UNDO_UNSUBSCRIBE_NOTE', note: note1 });
			expect(state.notes).toEqual([note2, note1]);
			expect(state.recentlyUnsubscribed).toEqual([]);
		});

		it('keeps a previously unread note unread locally', function () {
			let state = reducer(
				{ notes: [note1, note2] },
				{ type: 'UNSUBSCRIBE_NOTE', note: note2 }
			);
			state = reducer(state, { type: 'UNDO_UNSUBSCRIBE_NOTE', note: note2 });
			expect(state.notes[1]).toEqual({ ...note2, gitnewsMarkedUnread: true });
			expect(state.locallyUnreadNotes).toEqual([note2]);
		});
	});

	describe('DISMISS_UNSUBSCRIBED_NOTICE', function () {
		it('removes only the matching recently unsubscribed note', function () {
			const note1 = { id: 'a1', gitnewsAccountId: 'acc' };
			const note2 = { id: 'a2', gitnewsAccountId: 'acc' };
			let state = reducer(
				{ notes: [note1, note2] },
				{ type: 'UNSUBSCRIBE_NOTE', note: note1 }
			);
			state = reducer(state, { type: 'UNSUBSCRIBE_NOTE', note: note2 });
			const result = reducer(state, {
				type: 'DISMISS_UNSUBSCRIBED_NOTICE',
				noteId: 'gh_acc:acc-__-gh_id:a1',
			});
			expect(result.recentlyUnsubscribed.map((item) => item.note)).toEqual([
				note2,
			]);
		});
	});
});
