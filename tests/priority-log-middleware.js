/* globals describe, it, expect */
const {
	getLowPriorityChanges,
	formatLowPriorityChange,
} = require('../src/renderer/lib/priority-log-middleware');

const dismissedAt = Date.parse('2026-10-01T12:00:00Z');

const makeNote = (overrides = {}) => ({
	id: 'a1',
	gitnewsAccountId: 'acc',
	title: 'Stats: Use site traffic',
	repositoryFullName: 'Automattic/wpcom',
	unread: true,
	updatedAt: '2026-10-01T15:00:00Z',
	commentUrl: 'https://example.com/pull/1',
	api: { notification: { reason: 'review_requested' } },
	...overrides,
});

const makeState = (notes, overrides = {}) => ({
	notes,
	isLowPriorityEnabled: true,
	lowPriorityTitlePatterns: {},
	lowPriorityCommentPatterns: {},
	lowPriorityWindowHours: 72,
	...overrides,
});

describe('getLowPriorityChanges()', function () {
	it('finds a note that became low priority because it was dismissed', function () {
		const before = makeNote({ unread: false, gitnewsDismissedAt: dismissedAt });
		const after = makeNote({ gitnewsDismissedAt: dismissedAt });
		const changes = getLowPriorityChanges(
			makeState([before]),
			makeState([after])
		);
		expect(changes).toEqual([
			{ note: after, from: undefined, to: 'dismissed' },
		]);
	});

	it('finds a note that is no longer low priority', function () {
		const before = makeNote({ gitnewsDismissedAt: dismissedAt });
		const after = makeNote({ gitnewsDismissedAt: undefined });
		const changes = getLowPriorityChanges(
			makeState([before]),
			makeState([after])
		);
		expect(changes).toEqual([
			{ note: after, from: 'dismissed', to: undefined },
		]);
	});

	it('finds a change caused by a settings change', function () {
		const note = makeNote({ gitnewsDismissedAt: dismissedAt });
		const changes = getLowPriorityChanges(
			makeState([note], { isLowPriorityEnabled: false }),
			makeState([note])
		);
		expect(changes).toEqual([{ note, from: undefined, to: 'dismissed' }]);
	});

	it('ignores notes whose priority did not change', function () {
		const note = makeNote({ gitnewsDismissedAt: dismissedAt });
		expect(
			getLowPriorityChanges(
				makeState([note]),
				makeState([{ ...note, commentUrl: 'https://example.com/other' }])
			)
		).toEqual([]);
	});
});

describe('formatLowPriorityChange()', function () {
	it('includes why the note became low priority', function () {
		const message = formatLowPriorityChange({
			note: makeNote({ gitnewsDismissedAt: dismissedAt }),
			from: undefined,
			to: 'dismissed',
		});
		expect(message).toBe(
			'Low priority set (dismissed) for note a1 "Stats: Use site traffic" (Automattic/wpcom, updatedAt: 2026-10-01T15:00:00Z, reason: review_requested); dismissedAt: 2026-10-01T12:00:00.000Z, latest comment: https://example.com/pull/1, latestCommentMentionsYou: false'
		);
	});

	it('says what the note was before it stopped being low priority', function () {
		const message = formatLowPriorityChange({
			note: makeNote(),
			from: 'dismissed',
			to: undefined,
		});
		expect(message).toMatch(
			/^Low priority removed \(was dismissed\) for note a1/
		);
	});
});
