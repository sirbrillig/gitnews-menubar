import {
	BasicNote,
	Note,
	NoteReason,
	NotePriorityOverride,
	UnknownFetchError,
	AppReduxAction,
	LowPriorityTitlePatterns,
	LowPriorityCommentPatterns,
	LowPriorityPatterns,
	AppReduxState,
} from '../types';
import { AppDispatch } from './store';

const maxFetchInterval = secsToMs(300); // 5 minutes

export function getNoteId(note: Note) {
	return 'gh_acc:' + note.gitnewsAccountId + '-__-gh_id:' + note.id;
}

function hasNoteUpdated(note: Note, prevNote: Note): boolean {
	// First check if the updatedAt timestamp has changed between fetches
	if (note.updatedAt && prevNote.updatedAt) {
		// If timestamps differ, the note was updated on GitHub
		if (note.updatedAt !== prevNote.updatedAt) {
			return true;
		}
	}

	// Fallback to comparing against gitnewsSeenAt for backwards compatibility
	// and to handle the "seen" state logic
	if (!note.updatedAt || !prevNote.gitnewsSeenAt) {
		return false;
	}

	const updatedAt = Date.parse(note.updatedAt);
	const seenAt = prevNote.gitnewsSeenAt;

	// Allow tolerance for clock skew between GitHub servers and local machine.
	// GitHub's timestamps have second precision while Date.now() has millisecond precision,
	// and clocks may not be perfectly synchronized.
	const TOLERANCE_MS = 30_000;

	return updatedAt > seenAt + TOLERANCE_MS;
}

function getMatchingPrevNote(prevNotes: Note[], note: Note): Note | undefined {
	return prevNotes.find((prevNote) => getNoteId(prevNote) === getNoteId(note));
}

/**
 * Return all the new notes, but if they match one of the previous notes,
 * update the new note's "seen" and "unread" properties to match those of the
 * previous note.
 *
 * This allows updated unread notes which have been "seen" to retain that
 * property if the user has already seen them.
 *
 * Note that if a previous note is not in the new notes, it will not be
 * returned. To put it another way: we only return new notes and throw away all
 * old notes.
 */
export function mergeNotifications(
	prevNotes: Note[],
	nextNotes: Note[]
): Note[] {
	return nextNotes.map((note) => {
		const previousNote = getMatchingPrevNote(prevNotes, note);
		// If the note already existed and has not changed, replace all its
		// properties but preserve the special gitnews properties so "seen" or
		// "marked unread" notes stay "seen" or "unread".
		if (previousNote && !hasNoteUpdated(note, previousNote)) {
			return {
				...note,
				gitnewsSeen: previousNote.gitnewsSeen,
				gitnewsMarkedUnread: previousNote.gitnewsMarkedUnread,
				gitnewsOpenedAt: previousNote.gitnewsOpenedAt,
				gitnewsDismissedAt: previousNote.gitnewsDismissedAt,
				gitnewsDismissedReason: previousNote.gitnewsDismissedReason,
				gitnewsDismissedCommentUrl: previousNote.gitnewsDismissedCommentUrl,
				gitnewsPriorityOverride: previousNote.gitnewsPriorityOverride,
				// New activity ends a snooze, so only keep it if nothing changed.
				gitnewsSnooze: previousNote.gitnewsSnooze,
				// Preserve local "mark as read" action if the note hasn't been updated.
				// This prevents a race condition where marking a note as read locally
				// gets overwritten by a fetch that completes before the API call to
				// GitHub finishes.
				unread: previousNote.unread === false ? false : note.unread,
			};
		}
		// Always preserve gitnewsOpenedAt even when the note has new GitHub activity,
		// since it tracks when the user last opened the note in Gitnews. The same
		// goes for the dismissal data, which is used to decide if the new activity
		// is low priority, and for the user's manual priority, which would
		// otherwise be replaced by the automatic rules on every update.
		if (previousNote) {
			return {
				...note,
				gitnewsOpenedAt: previousNote.gitnewsOpenedAt,
				gitnewsDismissedAt: previousNote.gitnewsDismissedAt,
				gitnewsDismissedReason: previousNote.gitnewsDismissedReason,
				gitnewsDismissedCommentUrl: previousNote.gitnewsDismissedCommentUrl,
				gitnewsPriorityOverride: previousNote.gitnewsPriorityOverride,
			};
		}
		return note;
	});
}

export type SnoozeChoice =
	| 'one-hour'
	| 'three-hours'
	| 'tomorrow'
	| 'next-week'
	| 'until-update';

export const SNOOZE_CHOICES: Array<{ id: SnoozeChoice; label: string }> = [
	{ id: 'one-hour', label: 'For 1 hour' },
	{ id: 'three-hours', label: 'For 3 hours' },
	{ id: 'tomorrow', label: 'Until tomorrow morning' },
	{ id: 'next-week', label: 'Until next week' },
	{ id: 'until-update', label: 'Until there is new activity' },
];

/**
 * The hour of the day that a snooze until a morning ends.
 */
const SNOOZE_MORNING_HOUR = 9;

/**
 * Return when a snooze chosen at `now` should end, in milliseconds since the
 * epoch, or undefined if it only ends with new activity.
 */
export function getSnoozeUntil(
	choice: SnoozeChoice,
	now: number
): number | undefined {
	switch (choice) {
		case 'one-hour':
			return now + hoursToMs(1);
		case 'three-hours':
			return now + hoursToMs(3);
		case 'tomorrow': {
			const date = new Date(now);
			date.setDate(date.getDate() + 1);
			date.setHours(SNOOZE_MORNING_HOUR, 0, 0, 0);
			return date.getTime();
		}
		case 'next-week': {
			// The next Monday morning, a week away if today is Monday.
			const date = new Date(now);
			const daysUntilMonday = (8 - date.getDay()) % 7 || 7;
			date.setDate(date.getDate() + daysUntilMonday);
			date.setHours(SNOOZE_MORNING_HOUR, 0, 0, 0);
			return date.getTime();
		}
		case 'until-update':
			return undefined;
	}
}

/**
 * True if the note is snoozed until a time that has passed.
 */
export function isSnoozeOver(note: Note, now: number): boolean {
	const until = note.gitnewsSnooze?.until;
	return until !== undefined && until <= now;
}

export function isSnoozeChoice(value: string): value is SnoozeChoice {
	return SNOOZE_CHOICES.some((choice) => choice.id === value);
}

/**
 * Describe when a snooze ends, eg: "until 3:00 PM", "until Mon 9:00 AM".
 */
export function getSnoozeDescription(
	until: number | undefined,
	now: number
): string {
	if (until === undefined) {
		return 'until new activity';
	}
	const untilDate = new Date(until);
	const time = untilDate.toLocaleTimeString(undefined, {
		hour: 'numeric',
		minute: '2-digit',
	});
	if (untilDate.toDateString() === new Date(now).toDateString()) {
		return `until ${time}`;
	}
	if (until - now < hoursToMs(24 * 6)) {
		const weekday = untilDate.toLocaleDateString(undefined, {
			weekday: 'short',
		});
		return `until ${weekday} ${time}`;
	}
	const date = untilDate.toLocaleDateString(undefined, {
		month: 'short',
		day: 'numeric',
	});
	return `until ${date} ${time}`;
}

/**
 * The default for how long after a note is dismissed that new activity on it
 * is considered low priority. Long enough to cover a weekend.
 */
export const DEFAULT_LOW_PRIORITY_WINDOW_HOURS = 72;

export const LOW_PRIORITY_WINDOW_HOURS_CHOICES = [24, 48, 72, 96, 120, 168];

export const LOW_PRIORITY_WINDOW_MS = hoursToMs(
	DEFAULT_LOW_PRIORITY_WINDOW_HOURS
);

export function hoursToMs(hours: number): number {
	return hours * 60 * 60 * 1000;
}

/**
 * Return true if the value can be used as the low priority window.
 */
export function isValidLowPriorityWindowHours(hours: unknown): hours is number {
	return typeof hours === 'number' && Number.isFinite(hours) && hours > 0;
}

export type LowPriorityReason = 'comment' | 'dismissed' | 'manual' | 'title';

export interface LowPriorityOptions {
	/**
	 * True if activity shortly after dismissing a note should be low priority.
	 */
	isDismissalEnabled?: boolean;
	titlePatterns?: LowPriorityTitlePatterns;
	commentPatterns?: LowPriorityCommentPatterns;
	/**
	 * How long after dismissal new activity is considered low priority.
	 */
	windowMs?: number;
}

export function getLowPriorityOptions(
	state: Pick<
		AppReduxState,
		| 'isLowPriorityEnabled'
		| 'lowPriorityTitlePatterns'
		| 'lowPriorityCommentPatterns'
		| 'lowPriorityWindowHours'
	>
): LowPriorityOptions {
	return {
		isDismissalEnabled: state.isLowPriorityEnabled,
		titlePatterns: state.lowPriorityTitlePatterns ?? {},
		commentPatterns: state.lowPriorityCommentPatterns ?? {},
		windowMs: hoursToMs(
			isValidLowPriorityWindowHours(state.lowPriorityWindowHours)
				? state.lowPriorityWindowHours
				: DEFAULT_LOW_PRIORITY_WINDOW_HOURS
		),
	};
}

/**
 * Return true if the note should be shown with lower priority.
 *
 * See `getLowPriorityReason()`.
 */
export function isNoteLowPriority(
	note: Note,
	options: LowPriorityOptions = { isDismissalEnabled: true }
): boolean {
	return Boolean(getLowPriorityReason(note, options));
}

/**
 * Return why the unread note should be shown with lower priority, or
 * undefined if it should not be.
 *
 * A note is low priority if its title matches one of its repository's title
 * patterns, if its latest comment matches one of its repository's comment
 * patterns, or if it is unread again only because of activity shortly after
 * the user dismissed it (marked it read without opening it). That activity is
 * probably minor (a pushed commit, a rebase, an automated review). A new
 * mention overrides all of these, and so does a reply to one of the user's
 * review comments since the note was dismissed.
 *
 * Since comment patterns only look at the latest comment, a note that is low
 * priority because of a matching comment (like one from a bot) becomes normal
 * priority again when a comment that does not match is added.
 *
 * The user can also set the priority of a note manually, which overrides the
 * rules above. A manual low priority is still overridden by a new mention, but
 * a manual normal priority always wins.
 */
export function getLowPriorityReason(
	note: Note,
	{
		isDismissalEnabled = false,
		titlePatterns = {},
		commentPatterns = {},
		windowMs = LOW_PRIORITY_WINDOW_MS,
	}: LowPriorityOptions
): LowPriorityReason | undefined {
	if (!note.unread && !note.gitnewsMarkedUnread) {
		return undefined;
	}
	const override = note.gitnewsPriorityOverride;
	if (override?.priority === 'normal') {
		return undefined;
	}
	if (override?.priority === 'low') {
		return hasMentionSinceOverride(note, override) ? undefined : 'manual';
	}
	if (note.gitnewsMarkedUnread) {
		return undefined;
	}
	if (hasNewMention(note) || hasNewReply(note)) {
		return undefined;
	}
	if (
		doesTitleMatchPatterns(note.repositoryFullName, note.title, titlePatterns)
	) {
		return 'title';
	}
	if (
		doesTextMatchPatterns(
			note.repositoryFullName,
			note.commentExcerpt,
			commentPatterns
		)
	) {
		return 'comment';
	}
	if (
		isDismissalEnabled &&
		note.gitnewsDismissedAt &&
		isUpdateWithinLowPriorityWindow(
			note.gitnewsDismissedAt,
			note.updatedAt,
			windowMs
		)
	) {
		return 'dismissed';
	}
	return undefined;
}

/**
 * Return true if the note would be low priority because it was dismissed, if
 * that setting were turned on. Used to suggest the setting when it is off.
 */
export function wouldDismissalMakeNoteLowPriority(
	note: Note,
	titlePatterns: LowPriorityTitlePatterns = {},
	windowMs: number = LOW_PRIORITY_WINDOW_MS,
	commentPatterns: LowPriorityCommentPatterns = {}
): boolean {
	return (
		getLowPriorityReason(note, {
			isDismissalEnabled: true,
			titlePatterns,
			commentPatterns,
			windowMs,
		}) === 'dismissed'
	);
}

/**
 * Return true if the note mentions the user since it was dismissed or, if it
 * was never dismissed, if it mentions the user at all.
 */
function hasNewMention(note: Note): boolean {
	const reason = note.api?.notification?.reason;
	if (!note.gitnewsDismissedAt) {
		return isMentionReason(reason) || note.latestCommentMentionsYou === true;
	}
	if (hasReasonBecomeMention(reason, note.gitnewsDismissedReason)) {
		return true;
	}
	// A thread's reason stays "mention" forever once you are mentioned, so also
	// look for new comments that mention you.
	if (note.mentionFoundSince === note.gitnewsDismissedAt) {
		return true;
	}
	if (
		note.latestCommentMentionsYou &&
		note.commentUrl !== note.gitnewsDismissedCommentUrl
	) {
		return true;
	}
	return false;
}

/**
 * Return true if someone replied to one of the user's review comments since
 * the note was dismissed.
 */
function hasNewReply(note: Note): boolean {
	return Boolean(
		note.gitnewsDismissedAt && note.replyFoundSince === note.gitnewsDismissedAt
	);
}

/**
 * Return true if the note mentions the user since its priority was set
 * manually.
 */
function hasMentionSinceOverride(
	note: Note,
	override: NotePriorityOverride
): boolean {
	if (hasReasonBecomeMention(note.api?.notification?.reason, override.reason)) {
		return true;
	}
	return Boolean(
		note.latestCommentMentionsYou && note.commentUrl !== override.commentUrl
	);
}

/**
 * Return true if the user was mentioned recently in the note's thread rather
 * than only at some point in its history (a thread's reason stays "mention"
 * forever once you are mentioned).
 *
 * A mention is recent if it came after the note was dismissed or, if the note
 * was never dismissed, if the latest comment mentions the user.
 */
export function hasRecentMention(note: Note): boolean {
	if (!note.gitnewsDismissedAt) {
		return note.latestCommentMentionsYou === true;
	}
	return hasNewMention(note);
}

/**
 * Return true if the note should show a badge for mentioning the user.
 *
 * GitHub gives a notification only one reason, so a mention can be hidden
 * behind another reason (like a review request), which is why the latest
 * comment is checked too.
 */
export function shouldShowMentionBadge(note: Note): boolean {
	return (
		note.api?.notification?.reason === 'mention' ||
		note.latestCommentMentionsYou === true
	);
}

function isMentionReason(reason: NoteReason | undefined): boolean {
	return reason === 'mention' || reason === 'team_mention';
}

const compiledPatterns = new Map<string, RegExp | null>();

/**
 * Compile a title or comment pattern into a case-insensitive regular
 * expression, or return null if it is not valid.
 */
export function compileTitlePattern(pattern: string): RegExp | null {
	if (!compiledPatterns.has(pattern)) {
		let regexp: RegExp | null = null;
		try {
			regexp = new RegExp(pattern, 'i');
		} catch {
			regexp = null;
		}
		compiledPatterns.set(pattern, regexp);
	}
	return compiledPatterns.get(pattern) ?? null;
}

const LOW_PRIORITY_PATTERNS_EXPORT_VERSION = 1;

/**
 * Convert the low priority patterns into the JSON text of an export file.
 */
export function serializeLowPriorityPatterns({
	titlePatterns,
	commentPatterns,
}: LowPriorityPatterns): string {
	return (
		JSON.stringify(
			{
				version: LOW_PRIORITY_PATTERNS_EXPORT_VERSION,
				titlePatterns,
				commentPatterns,
			},
			null,
			2
		) + '\n'
	);
}

/**
 * Read the low priority patterns from the JSON text of an export file.
 *
 * Repo names are normalized to lowercase. Repos that are not in the form
 * `owner/name`, and patterns that are not valid regular expressions, are
 * skipped. Throws an Error if the text is not an export file.
 */
export function parseLowPriorityPatterns(text: string): LowPriorityPatterns {
	let data: unknown;
	try {
		data = JSON.parse(text);
	} catch {
		throw new Error('The file is not valid JSON.');
	}
	if (
		!isPlainObject(data) ||
		(data.version !== undefined &&
			data.version !== LOW_PRIORITY_PATTERNS_EXPORT_VERSION) ||
		(data.titlePatterns === undefined && data.commentPatterns === undefined)
	) {
		throw new Error('The file does not contain low priority patterns.');
	}
	return {
		titlePatterns: parsePatternsByRepo(data.titlePatterns),
		commentPatterns: parsePatternsByRepo(data.commentPatterns),
	};
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parsePatternsByRepo(value: unknown): Record<string, string[]> {
	if (value === undefined) {
		return {};
	}
	if (!isPlainObject(value)) {
		throw new Error('The file does not contain low priority patterns.');
	}
	return Object.entries(value).reduce<Record<string, string[]>>(
		(patternsByRepo, [repoName, patterns]) => {
			const repo = repoName.trim().toLowerCase();
			if (!/^[^/\s]+\/[^/\s]+$/.test(repo) || !Array.isArray(patterns)) {
				return patternsByRepo;
			}
			const validPatterns = patterns.filter(
				(pattern): pattern is string =>
					typeof pattern === 'string' &&
					pattern.trim() !== '' &&
					compileTitlePattern(pattern) !== null
			);
			if (validPatterns.length === 0) {
				return patternsByRepo;
			}
			return {
				...patternsByRepo,
				[repo]: Array.from(
					new Set([...(patternsByRepo[repo] ?? []), ...validPatterns])
				),
			};
		},
		{}
	);
}

export function doesTitleMatchPatterns(
	repositoryFullName: string | undefined,
	title: string | undefined,
	titlePatterns: LowPriorityTitlePatterns
): boolean {
	return doesTextMatchPatterns(repositoryFullName, title, titlePatterns);
}

function doesTextMatchPatterns(
	repositoryFullName: string | undefined,
	text: string | undefined,
	patternsByRepo: Record<string, string[]>
): boolean {
	if (!repositoryFullName || !text) {
		return false;
	}
	const patterns = patternsByRepo[repositoryFullName.toLowerCase()] ?? [];
	return patterns.some((pattern) =>
		Boolean(compileTitlePattern(pattern)?.test(text))
	);
}

function isUpdateWithinLowPriorityWindow(
	dismissedAt: number,
	updatedAtString: string,
	windowMs: number
): boolean {
	const updatedAt = Date.parse(updatedAtString);
	if (Number.isNaN(updatedAt)) {
		return false;
	}
	return updatedAt - dismissedAt <= windowMs;
}

function hasReasonBecomeMention(
	reason: NoteReason | undefined,
	dismissedReason: NoteReason | undefined
): boolean {
	if (reason === 'mention' && dismissedReason !== 'mention') {
		return true;
	}
	if (reason === 'team_mention' && dismissedReason !== 'team_mention') {
		return true;
	}
	return false;
}

/**
 * If the updated note might be shown as low priority, return the time since
 * which its comments should be searched for a new mention. Otherwise return
 * undefined, since the search would make extra API requests for no reason.
 */
export function getMentionsSinceForNote(
	existingNote: Note | undefined,
	basicNote: BasicNote,
	{
		isDismissalEnabled = false,
		titlePatterns = {},
		windowMs = LOW_PRIORITY_WINDOW_MS,
	}: LowPriorityOptions = {}
): number | undefined {
	const dismissedAt = existingNote?.gitnewsDismissedAt;
	if (!dismissedAt || !basicNote.unread || existingNote.gitnewsMarkedUnread) {
		return undefined;
	}
	if (
		hasReasonBecomeMention(
			basicNote.reason,
			existingNote.gitnewsDismissedReason
		)
	) {
		return undefined;
	}
	if (
		doesTitleMatchPatterns(
			basicNote.repositoryFullName,
			basicNote.title,
			titlePatterns
		)
	) {
		return dismissedAt;
	}
	if (
		isDismissalEnabled &&
		isUpdateWithinLowPriorityWindow(dismissedAt, basicNote.updatedAt, windowMs)
	) {
		return dismissedAt;
	}
	return undefined;
}

export interface RepoNoteGroup {
	repositoryFullName: string;
	notes: Note[];
}

/**
 * Group notes by repository, keeping their order within each group. Groups
 * are sorted alphabetically by repo name so that they don't jump around when
 * newer notes arrive (eg: from different accounts at slightly different
 * times).
 */
export function groupNotesByRepo(notes: Note[]): RepoNoteGroup[] {
	const groups = new Map<string, RepoNoteGroup>();
	notes.forEach((note) => {
		const key = note.repositoryFullName.toLowerCase();
		const group = groups.get(key);
		if (group) {
			group.notes.push(note);
			return;
		}
		groups.set(key, {
			repositoryFullName: note.repositoryFullName,
			notes: [note],
		});
	});
	return Array.from(groups.entries())
		.sort(([keyA], [keyB]) => keyA.localeCompare(keyB))
		.map(([, group]) => group);
}

export function msToSecs(ms: number): number {
	return Math.round(ms * 0.001);
}

export function secsToMs(secs: number): number {
	return secs * 1000;
}

export function isOfflineCode(code: string): boolean {
	const offlineCodes = [
		'ENETDOWN',
		'ENOTFOUND',
		'ETIMEDOUT',
		'ECONNABORTED',
		'ECONNRESET',
		'ENETUNREACH',
		'Z_BUF_ERROR',
	];
	return offlineCodes.includes(code);
}

export function getFetchInterval(interval: number, retryCount: number): number {
	const fetchInterval = interval * (retryCount + 1);
	if (fetchInterval > maxFetchInterval) {
		return maxFetchInterval;
	}
	return fetchInterval;
}

export function getErrorMessage(error: UnknownFetchError): string {
	if (!error) {
		return '';
	}
	if (typeof error === 'string') {
		return error;
	}
	return [
		error.status,
		error.code,
		error.statusText,
		error.message,
		error.url ? `for url ${error.url}` : '',
	]
		.filter(Boolean)
		.join('; ');
}

export function isGitHubOffline(error: UnknownFetchError): boolean {
	return Boolean(
		typeof error === 'object' &&
			error.status &&
			error.status.toString().startsWith('5')
	);
}

export function isTokenInvalid(error: UnknownFetchError): boolean {
	return Boolean(
		typeof error === 'object' &&
			error.status &&
			error.status.toString().startsWith('4')
	);
}

export function isInvalidJson(error: UnknownFetchError): boolean {
	return typeof error === 'object' && error.type === 'invalid-json';
}

export function isServerReturningHtml(error: UnknownFetchError): boolean {
	return (
		typeof error === 'object' &&
		typeof error.message === 'string' &&
		error.message.includes('<!DOCTYPE')
	);
}

export function getSecondsUntilNextFetch(
	lastChecked: number | false,
	fetchInterval: number
): number {
	const interval = fetchInterval - (Date.now() - (lastChecked || 0));
	return interval < 0 ? 0 : msToSecs(interval);
}

export function isAction(action: unknown): action is AppReduxAction {
	const typedAction = action as AppReduxAction;
	if (!('type' in typedAction)) {
		return false;
	}
	return true;
}

export function isDispatch(dispatch: unknown): dispatch is AppDispatch {
	if (typeof dispatch === 'function') {
		return true;
	}
	return false;
}

/**
 * Return a short description of the review comments that caused a note, like
 * "Replied to your review comment", or undefined if it was not caused by
 * review comments.
 */
export function getReviewCommentsLabel(note: Note): string | undefined {
	const reviewComments = note.reviewComments;
	if (!reviewComments) {
		return undefined;
	}
	if (reviewComments.count > 1) {
		return `Left ${reviewComments.count} review comments`;
	}
	if (reviewComments.isReplyToYou) {
		return 'Replied to your review comment';
	}
	if (reviewComments.isReply) {
		return 'Replied to a review comment';
	}
	return 'Left a review comment';
}

/**
 * Return a short description of the timeline activity that caused a note, like
 * "Pushed 2 commits", or undefined if it was not caused by timeline activity.
 */
export function getTimelineActivityLabel(note: Note): string | undefined {
	const activity = note.timelineActivity;
	if (!activity) {
		return undefined;
	}
	switch (activity.type) {
		case 'pushed':
			return activity.commitCount && activity.commitCount > 1
				? `Pushed ${activity.commitCount} commits`
				: 'Pushed a commit';
		case 'force_pushed':
			return 'Force-pushed the branch';
		case 'merged':
			return 'Merged the pull request';
		case 'closed':
			return 'Closed the pull request';
		case 'reopened':
			return 'Reopened the pull request';
		case 'review_requested':
			return activity.requestedTeam
				? `Requested a review from ${activity.requestedTeam}`
				: 'Requested your review';
	}
	return undefined;
}

/**
 * Return a description of the GitHub Actions run behind a CheckSuite note,
 * like `CI #12 failed`, or undefined if the note is not for a run.
 */
export function getWorkflowRunLabel(note: Note): string | undefined {
	const run = note.workflowRun;
	if (!run) {
		return undefined;
	}
	const number = run.runNumber ? ` #${run.runNumber}` : '';
	const name = run.workflowName
		? `${run.workflowName}${number}`
		: number
			? `Run${number}`
			: 'Workflow run';
	switch (run.conclusion) {
		case 'success':
			return `${name} succeeded`;
		case 'failure':
			return `${name} failed`;
		case 'cancelled':
			return `${name} was cancelled`;
		case 'skipped':
			return `${name} was skipped`;
	}
	return `${name} finished`;
}
