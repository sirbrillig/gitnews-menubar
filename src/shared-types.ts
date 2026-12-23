export type NoteReason =
	| 'assign'
	| 'author'
	| 'ci_activity'
	| 'comment'
	| 'manual'
	| 'mention'
	| 'push'
	| 'review_requested'
	| 'security_alert'
	| 'state_change'
	| 'subscribed'
	| 'team_mention'
	| 'your_activity';

/**
 * The state of a pull request review that caused a notification.
 */
export type ReviewState = 'APPROVED' | 'CHANGES_REQUESTED' | 'COMMENTED';

/**
 * Increase this when hydrated notes get new data so that notes cached by an
 * older version are hydrated again.
 */
export const NOTE_HYDRATION_VERSION = 9;

/**
 * Activity on a pull request's timeline that caused a notification but is not
 * a comment or a review.
 */
export type TimelineActivityType =
	| 'pushed'
	| 'force_pushed'
	| 'merged'
	| 'closed'
	| 'reopened'
	| 'review_requested';

/**
 * Describes the timeline activity (like a push) that caused a notification,
 * so it is clear what caused the notification.
 */
export interface TimelineActivityInfo {
	type: TimelineActivityType;

	/**
	 * The number of commits that were pushed. Only set for pushes.
	 */
	commitCount?: number;

	/**
	 * The team whose review was requested, if the review was not requested
	 * from the account's user. Only set for review requests.
	 */
	requestedTeam?: string;
}

export type WorkflowRunConclusion =
	| 'success'
	| 'failure'
	| 'cancelled'
	| 'skipped'
	| 'other';

/**
 * Describes the GitHub Actions run behind a CheckSuite notification.
 */
export interface WorkflowRunInfo {
	conclusion: WorkflowRunConclusion;

	/**
	 * The name of the workflow, like `CI`. Only set if the run was found and
	 * the name differs from the one in the note's title.
	 */
	workflowName?: string;

	/**
	 * Only set if the run was found.
	 */
	runNumber?: number;
}

/**
 * Describes the comments of a pull request review that has no body, so it is
 * clear what caused the notification.
 */
export interface ReviewCommentsInfo {
	/**
	 * The number of comments in the review.
	 */
	count: number;

	/**
	 * True if the previewed comment is a reply in a review comment thread.
	 */
	isReply: boolean;

	/**
	 * True if the previewed comment is a reply in a review comment thread
	 * started by the account's user.
	 */
	isReplyToYou: boolean;
}

export interface NoteApi {
	subject?: { state?: string; merged?: boolean; draft?: boolean };
	notification?: { reason?: NoteReason };
}

export interface NotePriorityOverride {
	priority: 'low' | 'normal';

	/**
	 * The notification reason at the time the override was set, so a new
	 * mention can override a manual low priority.
	 */
	reason?: NoteReason;

	/**
	 * The `commentUrl` at the time the override was set, so we can tell if a
	 * later comment mentions the user.
	 */
	commentUrl?: string;
}

export interface NoteSnooze {
	/**
	 * Number of milliseconds since the epoc (what Date.now() returns).
	 */
	snoozedAt: number;

	/**
	 * Number of milliseconds since the epoc (what Date.now() returns), or
	 * undefined to snooze until the note gets new activity.
	 */
	until?: number;
}

export interface Note {
	id: string;
	url: string;
	title: string;
	unread: boolean;
	repositoryFullName: string;
	gitnewsMarkedUnread?: boolean;
	gitnewsSeen?: boolean;
	gitnewsIsInvalid?: boolean;

	/**
	 * Set if some of the note's details could not be fetched so that it is
	 * hydrated again on the next fetch rather than reused from the cache.
	 */
	gitnewsHydrationFailed?: boolean;

	/**
	 * Number of milliseconds since the epoc (what Date.now() returns).
	 */
	gitnewsSeenAt?: number;

	/**
	 * Number of milliseconds since the epoc (what Date.now() returns).
	 * Set when the user opens or manually marks the note as read in Gitnews.
	 */
	gitnewsOpenedAt?: number;

	/**
	 * Number of milliseconds since the epoc (what Date.now() returns).
	 * Set when the user marks the note as read with the mark-as-read button
	 * without opening it. Cleared when the note is opened.
	 */
	gitnewsDismissedAt?: number;

	/**
	 * The notification reason at the time the note was dismissed, so we can
	 * tell if a later update brought a new reason (like a mention).
	 */
	gitnewsDismissedReason?: NoteReason;

	/**
	 * The `commentUrl` at the time the note was dismissed, so we can tell if a
	 * later update added a new comment.
	 */
	gitnewsDismissedCommentUrl?: string;

	/**
	 * Set when the user manually marks the note as low priority or removes its
	 * low priority. This overrides the automatic low priority rules and is kept
	 * when the note gets new activity.
	 */
	gitnewsPriorityOverride?: NotePriorityOverride;

	/**
	 * Set when the user snoozes the note to hide it from the unread list until
	 * `until` passes or the note gets new activity, whichever comes first.
	 */
	gitnewsSnooze?: NoteSnooze;

	/**
	 * True if the latest comment on the note mentions the account's user.
	 */
	latestCommentMentionsYou?: boolean;

	/**
	 * Set to the `mentionsSince` timestamp of the BasicNote if any comment or
	 * review made after that time mentions the account's user.
	 */
	mentionFoundSince?: number;

	/**
	 * Set to the `mentionsSince` timestamp of the BasicNote if someone else
	 * replied after that time to a review comment thread started by the
	 * account's user.
	 */
	replyFoundSince?: number;

	/**
	 * True if the account's user created the issue or pull request.
	 */
	authoredByYou?: boolean;

	api: NoteApi;
	commentUrl: string;

	/**
	 * ISO 8601 formatted date string like `2017-08-23T18:20:00Z`.
	 */
	updatedAt: string;

	repositoryName: string;
	type: string;
	subjectUrl: string;
	commentAvatar?: string;
	repositoryOwnerAvatar?: string;

	/**
	 * Avatar URLs to try in order if `commentAvatar` fails to load, which can
	 * happen on GitHub Enterprise Servers.
	 */
	commentAvatarFallbacks?: string[];

	commentUsername: string;

	/**
	 * The user who created the issue or pull request, which may differ from
	 * the author of the latest comment (often a bot).
	 */
	subjectAuthorLogin?: string;
	subjectAuthorAvatar?: string;
	subjectAuthorAvatarFallbacks?: string[];

	/**
	 * A short plain-text excerpt of the latest comment (or the issue/PR
	 * description if there are no comments yet).
	 */
	commentExcerpt?: string;

	/**
	 * Set if the latest activity on a pull request is a review rather than a
	 * comment, in which case the comment data describes the review.
	 */
	reviewState?: ReviewState;

	/**
	 * Set if the latest activity is a review with no body, in which case the
	 * comment data describes the latest of the review's comments.
	 */
	reviewComments?: ReviewCommentsInfo;

	/**
	 * Set if the latest activity on a pull request is something like a push
	 * rather than a comment or a review. For a push, the comment data
	 * describes the newest commit pushed.
	 */
	timelineActivity?: TimelineActivityInfo;

	/**
	 * Set if the note is a CheckSuite notification for a GitHub Actions run.
	 * The comment data describes the user who triggered the run.
	 */
	workflowRun?: WorkflowRunInfo;

	/**
	 * The `NOTE_HYDRATION_VERSION` at the time the note was hydrated.
	 */
	gitnewsHydrationVersion?: number;

	gitnewsAccountId: AccountInfo['id'];
}

export interface BasicNote {
	id: string;
	url: string;
	repositoryFullName: string;
	repositoryName: string;
	repositoryOwnerAvatar: string;
	reason: NoteReason;
	unread: boolean;
	updatedAt: string;
	title: string;
	type: string;
	subjectUrl: string;
	latestCommentUrl: string;
	gitnewsAccountId: string;

	/**
	 * Number of milliseconds since the epoc. If set, enriching the note will
	 * look through all comments and reviews made after this time for a mention
	 * of the account's user or a reply to one of their review comments.
	 */
	mentionsSince?: number;
}

export interface AccountInfo {
	id: string;
	name: string;
	apiKey: string;
	serverUrl: string;
	proxyUrl?: string;
	isInvalid?: boolean;
	/**
	 * True if the saved token could not be decrypted (eg: access to the
	 * keychain was denied). In that case `apiKey` will be empty.
	 */
	isTokenUnreadable?: boolean;
}

export interface FetchErrorObject {
	code?: string;
	name?: string;
	message?: string;
	statusText?: string;
	status?: number;
	url?: string;
	type?: string;
	accountId: string;
}

/**
 * An item in a native context menu shown by the main process. Choosing an item
 * resolves the request with its `id`.
 */
/**
 * Where to show a context menu, in window coordinates.
 */
export interface ContextMenuPosition {
	x: number;
	y: number;
}

export type ContextMenuItem =
	| { type: 'separator' }
	| { id: string; label: string; enabled?: boolean }
	| { label: string; submenu: ContextMenuItem[] };

/**
 * A newer release of Gitnews that the app can update itself to.
 */
export interface AppUpdate {
	version: string;
	releaseUrl: string;
}
