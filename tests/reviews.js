/* globals describe, it */
const {
	doesActivityExplainUpdate,
	findReviewForUpdate,
	findReviewRepliesToUser,
	getLatestReviewComment,
} = require('../src/main/lib/reviews');

function makeReview(overrides = {}) {
	return {
		html_url: 'https://github.com/owner/repo/pull/1#pullrequestreview-1',
		body: 'Looks good',
		state: 'APPROVED',
		submitted_at: '2026-10-19T14:17:56Z',
		user: {
			login: 'reviewer',
			avatar_url: 'https://example.com/reviewer.png',
		},
		...overrides,
	};
}

describe('findReviewForUpdate()', function () {
	it('returns a review submitted shortly before the update', function () {
		const review = makeReview();
		expect(
			findReviewForUpdate([review], '2026-10-19T14:18:17Z', 'viewer')
		).toEqual(review);
	});

	it('returns the latest matching review', function () {
		const older = makeReview({
			state: 'COMMENTED',
			submitted_at: '2026-10-19T14:15:00Z',
		});
		const newer = makeReview({ submitted_at: '2026-10-19T14:17:56Z' });
		expect(
			findReviewForUpdate([newer, older], '2026-10-19T14:18:17Z', 'viewer')
		).toEqual(newer);
	});

	it('ignores reviews submitted long before the update', function () {
		const review = makeReview({ submitted_at: '2026-10-18T14:17:56Z' });
		expect(
			findReviewForUpdate([review], '2026-10-19T14:18:17Z', 'viewer')
		).toBeUndefined();
	});

	it('ignores reviews submitted after the update', function () {
		const review = makeReview({ submitted_at: '2026-10-19T15:00:00Z' });
		expect(
			findReviewForUpdate([review], '2026-10-19T14:18:17Z', 'viewer')
		).toBeUndefined();
	});

	it('ignores reviews by the viewer', function () {
		const review = makeReview({
			user: { login: 'Viewer', avatar_url: 'https://example.com/v.png' },
		});
		expect(
			findReviewForUpdate([review], '2026-10-19T14:18:17Z', 'viewer')
		).toBeUndefined();
	});

	it('ignores pending and dismissed reviews', function () {
		const reviews = [
			makeReview({ state: 'PENDING' }),
			makeReview({ state: 'DISMISSED' }),
		];
		expect(
			findReviewForUpdate(reviews, '2026-10-19T14:18:17Z', 'viewer')
		).toBeUndefined();
	});

	it('returns a review with an empty body', function () {
		const review = makeReview({ body: '' });
		expect(
			findReviewForUpdate([review], '2026-10-19T14:18:17Z', 'viewer')
		).toEqual(review);
	});

	it('ignores reviews submitted before the newerThan time', function () {
		const review = makeReview({ submitted_at: '2026-10-19T14:15:00Z' });
		expect(
			findReviewForUpdate(
				[review],
				'2026-10-19T14:18:17Z',
				'viewer',
				'2026-10-19T14:16:00Z'
			)
		).toBeUndefined();
	});

	it('returns reviews submitted after the newerThan time', function () {
		const review = makeReview();
		expect(
			findReviewForUpdate(
				[review],
				'2026-10-19T14:18:17Z',
				'viewer',
				'2026-10-19T14:16:00Z'
			)
		).toEqual(review);
	});
});

describe('doesActivityExplainUpdate()', function () {
	it('returns true for activity at the time of the update', function () {
		expect(
			doesActivityExplainUpdate('2026-10-19T14:18:00Z', '2026-10-19T14:18:17Z')
		).toBe(true);
	});

	it('returns false for activity well before the update', function () {
		expect(
			doesActivityExplainUpdate('2026-10-19T14:10:00Z', '2026-10-19T14:18:17Z')
		).toBe(false);
	});

	it('returns true if the activity time is unknown', function () {
		expect(doesActivityExplainUpdate(undefined, '2026-10-19T14:18:17Z')).toBe(
			true
		);
	});
});

describe('getLatestReviewComment()', function () {
	function makeComment(overrides = {}) {
		return {
			id: 1,
			html_url: 'https://github.com/owner/repo/pull/1#discussion_r1',
			body: 'Good point, fixed',
			created_at: '2026-10-19T14:17:56Z',
			in_reply_to_id: 5,
			user: {
				login: 'reviewer',
				avatar_url: 'https://example.com/reviewer.png',
			},
			...overrides,
		};
	}

	it('returns undefined if there are no comments', function () {
		expect(getLatestReviewComment([])).toBeUndefined();
	});

	it('returns the only comment', function () {
		const comment = makeComment();
		expect(getLatestReviewComment([comment])).toEqual(comment);
	});

	it('returns the most recently created comment', function () {
		const older = makeComment({ id: 1, created_at: '2026-10-19T14:15:00Z' });
		const newer = makeComment({ id: 2, created_at: '2026-10-19T14:17:00Z' });
		expect(getLatestReviewComment([newer, older])).toEqual(newer);
		expect(getLatestReviewComment([older, newer])).toEqual(newer);
	});

	it('ignores comments without a URL', function () {
		const comment = makeComment({ created_at: '2026-10-19T14:15:00Z' });
		const invalid = makeComment({ html_url: undefined });
		expect(getLatestReviewComment([comment, invalid])).toEqual(comment);
	});

	it('returns a comment with an unknown creation time', function () {
		const comment = makeComment({ created_at: undefined });
		expect(getLatestReviewComment([comment])).toEqual(comment);
	});
});

describe('findReviewRepliesToUser()', function () {
	const since = Date.parse('2026-12-17T20:00:00Z');
	const makeReply = (overrides = {}) => ({
		id: 2,
		in_reply_to_id: 1,
		created_at: '2026-12-18T07:14:35Z',
		user: { login: 'author' },
		...overrides,
	});

	it('finds a reply to a thread the user started', function () {
		const comments = [
			{ id: 1, created_at: since, user: { login: 'Me' } },
			makeReply(),
		];
		expect(findReviewRepliesToUser(comments, 'me', since)).toEqual({
			found: true,
			unknownThreadIds: [],
		});
	});

	it('finds a reply that is followed by another reply in the same thread', function () {
		const comments = [
			{ id: 1, created_at: since, user: { login: 'me' } },
			makeReply(),
			makeReply({ id: 3, created_at: '2026-12-18T08:52:58Z' }),
		];
		expect(findReviewRepliesToUser(comments, 'me', since).found).toBe(true);
	});

	it('returns the thread to look up if it started before the search', function () {
		expect(
			findReviewRepliesToUser(
				[makeReply(), makeReply({ id: 3, in_reply_to_id: 4 })],
				'me',
				since
			)
		).toEqual({ found: false, unknownThreadIds: [1, 4] });
	});

	it('only returns each unknown thread once', function () {
		expect(
			findReviewRepliesToUser([makeReply(), makeReply({ id: 3 })], 'me', since)
				.unknownThreadIds
		).toEqual([1]);
	});

	it('ignores a thread someone else started', function () {
		const comments = [
			{ id: 1, created_at: since, user: { login: 'other' } },
			makeReply(),
		];
		expect(findReviewRepliesToUser(comments, 'me', since)).toEqual({
			found: false,
			unknownThreadIds: [],
		});
	});

	it("ignores the user's own replies", function () {
		expect(
			findReviewRepliesToUser(
				[makeReply({ user: { login: 'me' } })],
				'me',
				since
			)
		).toEqual({ found: false, unknownThreadIds: [] });
	});

	it('ignores comments that are not replies', function () {
		expect(
			findReviewRepliesToUser(
				[makeReply({ in_reply_to_id: undefined })],
				'me',
				since
			)
		).toEqual({ found: false, unknownThreadIds: [] });
	});

	it('ignores replies made before the search that were edited since', function () {
		expect(
			findReviewRepliesToUser(
				[makeReply({ created_at: '2026-12-17T19:00:00Z' })],
				'me',
				since
			)
		).toEqual({ found: false, unknownThreadIds: [] });
	});
});
