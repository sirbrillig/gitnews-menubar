import {
	secsToMs,
	getNoteId,
	mergeNotifications,
	getFetchInterval,
	hoursToMs,
	isValidLowPriorityWindowHours,
	DEFAULT_LOW_PRIORITY_WINDOW_HOURS,
	getLowPriorityOptions,
	getLowPriorityReason,
	isSnoozeOver,
} from '../lib/helpers';
import {
	AppReduxState,
	AppReduxAction,
	Note,
	ActionSetAccounts,
	ActionSetDemoMode,
	ActionChangeToOffline,
	ActionGotNotes,
	ActionAddConnectionError,
	ActionAddAccountFetchError,
	ActionSetAccountMissingTokenScopes,
	ActionFetchBegin,
	ActionFetchEnd,
	ActionMarkAllNotesSeen,
	ActionClearErrors,
	ActionMarkUnread,
	ActionUndoMarkNotesRead,
	ActionSetMarkReadUndoEnabled,
	ActionSetKeyboardShortcutsEnabled,
	ActionDismissMarkedReadNotice,
	ActionMarkRead,
	RecentlyMarkedRead,
	ActionUnmuteRepo,
	ActionMuteRepo,
	ActionInitToken,
	FilterType,
	ActionToggleTokenInvalid,
	AccountInfo,
	ActionSelectAccount,
	ActionInitSetAccounts,
	ActionUnsubscribeNote,
	ActionSetNotePriority,
	ActionRemoveNoteLowPriority,
	NotePriorityOverride,
	ActionUndoUnsubscribeNote,
	ActionDismissUnsubscribedNotice,
	MarkReadSource,
	ActionSetLowPriorityEnabled,
	ActionSetGroupByRepoEnabled,
	ActionSetRepoCollapsed,
	ActionSetLowPriorityCollapsed,
	ActionSnoozeNote,
	ActionUnsnoozeNote,
	ActionWakeSnoozedNotes,
	ActionSetSnoozedCollapsed,
	ActionSetDetectedMentionsFilterEnabled,
	ActionSetHideClosed,
	ActionSetHideLowPriority,
	ActionSetLowPriorityTitlePatterns,
	ActionSetLowPriorityCommentPatterns,
	ActionImportLowPriorityPatterns,
	LowPriorityPatterns,
	ActionSetLowPriorityWindowHours,
	ActionDismissFeatureTip,
	ActionResetFeatureTips,
	FeatureTipId,
} from '../types';
import { MARKED_READ_NOTICE_DURATION_MS } from '../lib/constants';

const defaultFetchInterval = secsToMs(120);

/**
 * How long a note opened in Gitnews stays in the read list after GitHub stops
 * returning it (eg: an old note that was marked unread locally).
 */
const RECENTLY_OPENED_RETENTION_MS = hoursToMs(24);

const initialState: AppReduxState = {
	token: undefined,
	notes: [],
	errors: [],
	accountsWithFetchErrors: [],
	accountsMissingTokenScopes: {},
	mutedRepos: [],
	fetchingInProgress: false,
	lastChecked: false,
	lastSuccessfulCheck: false,
	fetchingStartedAt: false,
	fetchInterval: defaultFetchInterval,
	fetchRetryCount: 0,
	offline: false,
	isAutoLoadEnabled: false,
	filterType: 'all',
	appVisible: false,
	newSinceOpenNoteIds: [],
	isDemoMode: false,
	isLogging: false,
	isTokenInvalid: false,
	accounts: [],
	selectedAccount: undefined,
	locallyUnreadNotes: [],
	showUnreadOnly: false,
	hideClosed: false,
	hideLowPriority: false,
	recentlyUnsubscribed: [],
	recentlyMarkedRead: undefined,
	isLowPriorityEnabled: false,
	lowPriorityTitlePatterns: {},
	lowPriorityCommentPatterns: {},
	lowPriorityWindowHours: DEFAULT_LOW_PRIORITY_WINDOW_HOURS,
	isGroupByRepoEnabled: false,
	collapsedRepos: [],
	isLowPriorityCollapsed: false,
	isSnoozedCollapsed: true,
	isDetectedMentionsFilterEnabled: true,
	isMarkReadUndoEnabled: true,
	isKeyboardShortcutsEnabled: false,
	dismissedFeatureTips: [],
	lastFeatureTipDismissedAt: false,
};

/**
 * Add a note that is being marked read to the notes that can be undone. Notes
 * marked read while the undo notice is still showing are added to it so that
 * they can all be undone together.
 */
function getRecentlyMarkedRead(
	state: AppReduxState,
	action: ActionMarkRead
): RecentlyMarkedRead | undefined {
	const isUndoable =
		(state.isMarkReadUndoEnabled ?? true) &&
		(action.source === 'dismiss' || action.source === 'dismiss-keep-priority');
	if (!isUndoable) {
		return state.recentlyMarkedRead;
	}
	const noteId = getNoteId(action.note);
	const previousNote = state.notes.find((note) => getNoteId(note) === noteId);
	if (!previousNote) {
		return state.recentlyMarkedRead;
	}
	const now = Date.now();
	const recent = state.recentlyMarkedRead;
	const earlierNotes =
		recent && now - recent.markedReadAt < MARKED_READ_NOTICE_DURATION_MS
			? recent.notes.filter((note) => getNoteId(note) !== noteId)
			: [];
	return { notes: [...earlierNotes, previousNote], markedReadAt: now };
}

function setAllAccountsValid(accounts: AccountInfo[]): AccountInfo[] {
	return accounts.map((account) => {
		return {
			...account,
			isInvalid: false,
		};
	});
}

function setAccountInvalid(
	allAccounts: AccountInfo[],
	accountId: string,
	isInvalid: boolean
): AccountInfo[] {
	// Keep the accounts in their original order so the account list does not
	// shuffle when one of them fails.
	return allAccounts.map((account) =>
		account.id === accountId ? { ...account, isInvalid } : account
	);
}

export function createReducer() {
	return function (
		state: AppReduxState | undefined,
		action: AppReduxAction
	): AppReduxState {
		if (!state) {
			state = { ...initialState };
		}
		switch (action.type) {
			case 'SET_TOKEN_INVALID':
				return {
					...state,
					isTokenInvalid: action.isInvalid,
					accounts: setAccountInvalid(
						state.accounts,
						action.accountId,
						action.isInvalid
					),
				};
			case 'TOGGLE_LOGGING':
				return { ...state, isLogging: action.isLogging };
			case 'SET_DEMO_MODE':
				return { ...state, isDemoMode: action.isDemoMode };
			case 'NOTE_APP_VISIBLE':
				return { ...state, appVisible: action.visible };
			case 'FETCH_BEGIN':
				return Object.assign({}, state, {
					fetchingInProgress: true,
					fetchingStartedAt: Date.now(),
				});
			case 'FETCH_END':
				return Object.assign({}, state, { fetchingInProgress: false });
			case 'ADD_CONNECTION_ERROR':
				return Object.assign({}, state, {
					errors: [...state.errors, action.error],
					lastChecked: Date.now(),
				});
			case 'ADD_ACCOUNT_FETCH_ERROR':
				return {
					...state,
					lastChecked: Date.now(),
					accountsWithFetchErrors: state.accountsWithFetchErrors.includes(
						action.accountId
					)
						? state.accountsWithFetchErrors
						: [...state.accountsWithFetchErrors, action.accountId],
				};
			case 'SET_ACCOUNT_MISSING_TOKEN_SCOPES':
				if (
					(state.accountsMissingTokenScopes[action.accountId] ?? []).join() ===
					action.missingScopes.join()
				) {
					return state;
				}
				return {
					...state,
					accountsMissingTokenScopes: {
						...state.accountsMissingTokenScopes,
						[action.accountId]: action.missingScopes,
					},
				};
			case 'CLEAR_ERRORS':
				return Object.assign({}, state, { errors: [] });
			case 'MARK_NOTE_UNREAD': {
				const noteId = getNoteId(action.note);
				const existingLocallyUnread = state.locallyUnreadNotes ?? [];
				const filtered = existingLocallyUnread.filter(
					(n) => getNoteId(n) !== noteId
				);
				return {
					...state,
					notes: state.notes.map((note) =>
						getNoteId(note) === noteId
							? {
									...note,
									gitnewsMarkedUnread: true,
									gitnewsSnooze: undefined,
									// Marking a note unread means it matters, so drop a manual
									// low priority.
									gitnewsPriorityOverride:
										note.gitnewsPriorityOverride?.priority === 'low'
											? undefined
											: note.gitnewsPriorityOverride,
								}
							: note
					),
					locallyUnreadNotes: [...filtered, action.note],
				};
			}
			case 'SET_NOTE_PRIORITY': {
				const noteId = getNoteId(action.note);
				const priority = action.priority;
				return {
					...state,
					notes: state.notes.map((note) =>
						getNoteId(note) === noteId
							? {
									...note,
									gitnewsPriorityOverride: priority
										? {
												priority,
												reason: note.api?.notification?.reason,
												commentUrl: note.commentUrl,
											}
										: undefined,
								}
							: note
					),
				};
			}
			case 'REMOVE_NOTE_LOW_PRIORITY': {
				const noteId = getNoteId(action.note);
				return {
					...state,
					notes: state.notes.map((note) =>
						getNoteId(note) === noteId ? withoutLowPriority(note, state) : note
					),
				};
			}
			case 'MARK_NOTE_READ': {
				const noteId = getNoteId(action.note);
				const isDismissed = action.source === 'dismiss';
				return {
					...state,
					recentlyMarkedRead: getRecentlyMarkedRead(state, action),
					notes: state.notes.map((note) =>
						getNoteId(note) === noteId
							? {
									...note,
									unread: false,
									gitnewsMarkedUnread: false,
									gitnewsSnooze: undefined,
									gitnewsOpenedAt: Date.now(),
									// Remember notes dismissed without being opened so that
									// minor follow-up activity can be shown as low priority.
									gitnewsDismissedAt: isDismissed ? Date.now() : undefined,
									gitnewsDismissedReason: isDismissed
										? note.api?.notification?.reason
										: undefined,
									gitnewsDismissedCommentUrl: isDismissed
										? note.commentUrl
										: undefined,
								}
							: note
					),
					locallyUnreadNotes: (state.locallyUnreadNotes ?? []).filter(
						(n) => getNoteId(n) !== noteId
					),
				};
			}
			case 'UNDO_MARK_NOTES_READ': {
				const previousNotes = state.recentlyMarkedRead?.notes ?? [];
				if (previousNotes.length === 0) {
					return state;
				}
				// The notes were already marked read on GitHub, which cannot be
				// reversed through the API, so keep them unread locally instead.
				const restoredById = new Map(
					previousNotes.map((note) => [
						getNoteId(note),
						{ ...note, gitnewsMarkedUnread: true },
					])
				);
				const existingIds = new Set(state.notes.map(getNoteId));
				return {
					...state,
					notes: [
						...state.notes.map(
							(note) => restoredById.get(getNoteId(note)) ?? note
						),
						// Notes that GitHub stopped returning in the meantime.
						...[...restoredById.values()].filter(
							(note) => !existingIds.has(getNoteId(note))
						),
					],
					locallyUnreadNotes: [
						...(state.locallyUnreadNotes ?? []).filter(
							(note) => !restoredById.has(getNoteId(note))
						),
						...previousNotes,
					],
					recentlyMarkedRead: undefined,
				};
			}
			case 'DISMISS_MARKED_READ_NOTICE':
				return { ...state, recentlyMarkedRead: undefined };
			case 'UNSUBSCRIBE_NOTE': {
				const noteId = getNoteId(action.note);
				return {
					...state,
					notes: state.notes.filter((note) => getNoteId(note) !== noteId),
					locallyUnreadNotes: (state.locallyUnreadNotes ?? []).filter(
						(n) => getNoteId(n) !== noteId
					),
					// Keep a reference to the note briefly so the user has a way to get
					// back to the thread; once it's gone there's no way to find it.
					recentlyUnsubscribed: [
						...(state.recentlyUnsubscribed ?? []).filter(
							(item) => getNoteId(item.note) !== noteId
						),
						{ note: action.note, unsubscribedAt: Date.now() },
					],
				};
			}
			case 'UNDO_UNSUBSCRIBE_NOTE': {
				const noteId = getNoteId(action.note);
				// Unsubscribing also marked the note as read on GitHub, which cannot
				// be reversed through the API, so keep it unread locally instead.
				const restoredNote = action.note.unread
					? { ...action.note, gitnewsMarkedUnread: true }
					: action.note;
				return {
					...state,
					notes: [
						...state.notes.filter((note) => getNoteId(note) !== noteId),
						restoredNote,
					],
					locallyUnreadNotes: action.note.unread
						? [
								...(state.locallyUnreadNotes ?? []).filter(
									(n) => getNoteId(n) !== noteId
								),
								action.note,
							]
						: state.locallyUnreadNotes,
					recentlyUnsubscribed: (state.recentlyUnsubscribed ?? []).filter(
						(item) => getNoteId(item.note) !== noteId
					),
				};
			}
			case 'DISMISS_UNSUBSCRIBED_NOTICE':
				return {
					...state,
					recentlyUnsubscribed: (state.recentlyUnsubscribed ?? []).filter(
						(item) => getNoteId(item.note) !== action.noteId
					),
				};
			case 'MARK_ALL_NOTES_SEEN': {
				const newSinceOpenNoteIds = state.notes
					.filter((note) => note.api && note.unread && !note.gitnewsSeen)
					.map(getNoteId);
				const notes = state.notes
					.filter((x) => x.api)
					.map((note) => ({
						...note,
						gitnewsSeen: true,
						gitnewsSeenAt: Date.now(),
					}));
				return { ...state, notes, newSinceOpenNoteIds };
			}
			case 'SET_INITIAL_ACCOUNTS':
			case 'SET_ACCOUNTS':
				// Every account starts out valid again, so the invalid token notice
				// must be cleared too or it would name no accounts. The fetch that
				// follows will flag any account that is still invalid.
				return {
					...state,
					isTokenInvalid: false,
					accounts: setAllAccountsValid(action.accounts),
				};
			case 'SELECT_ACCOUNT':
				return {
					...state,
					selectedAccount: action.account,
				};
			case 'SET_INITIAL_TOKEN':
				return Object.assign({}, state, {
					token: action.token,
					isTokenInvalid: false,
				});
			case 'OFFLINE':
				return Object.assign({}, state, {
					offline: true,
					lastChecked: Date.now(),
					fetchInterval: getFetchInterval(secsToMs(60), state.fetchRetryCount),
					fetchRetryCount: state.fetchRetryCount + 1,
				});
			case 'NOTES_RETRIEVED': {
				const newNotes = mergeNotifications(state.notes, action.notes);
				const mergedIds = new Set(newNotes.map(getNoteId));
				const existingLocallyUnread = state.locallyUnreadNotes ?? [];

				// Re-inject locally-unread notes that fell off the GitHub response
				const notesToReinsert = existingLocallyUnread
					.filter((note) => !mergedIds.has(getNoteId(note)))
					.map((note) => ({ ...note, gitnewsMarkedUnread: true }));
				const reinsertedIds = new Set(notesToReinsert.map(getNoteId));

				// Keep notes the user recently opened even if GitHub no longer returns
				// them so they still appear in the read list.
				const accountIds = new Set((state.accounts ?? []).map((acc) => acc.id));
				const recentlyOpenedToKeep = state.notes.filter(
					(note) =>
						!mergedIds.has(getNoteId(note)) &&
						!reinsertedIds.has(getNoteId(note)) &&
						!note.unread &&
						!note.gitnewsMarkedUnread &&
						accountIds.has(note.gitnewsAccountId) &&
						Date.now() - (note.gitnewsOpenedAt ?? 0) <
							RECENTLY_OPENED_RETENTION_MS
				);
				const allNotes = [
					...newNotes,
					...notesToReinsert,
					...recentlyOpenedToKeep,
				];

				// Update stored copies with latest data from fetch (keeps backup fresh)
				const freshById = new Map(newNotes.map((n) => [getNoteId(n), n]));
				const updatedLocallyUnread = existingLocallyUnread.map((localNote) => {
					const fresh = freshById.get(getNoteId(localNote));
					return fresh ? { ...fresh, gitnewsMarkedUnread: true } : localNote;
				});

				const unseen = allNotes.filter((note) => !note.gitnewsSeen);
				const unread = allNotes.filter((note) => note.unread);
				window.electronApi?.logMessage(
					`Storing notifications in store. ${unseen.length} unseen/${unread.length} unread/${allNotes.length} total`,
					'info'
				);
				unseen.forEach((note) => {
					window.electronApi?.logMessage(`Unseen: ${note.title}`, 'info');
				});
				return {
					...state,
					offline: false,
					isTokenInvalid: false,
					lastChecked: Date.now(),
					lastSuccessfulCheck: Date.now(),
					fetchRetryCount: 0,
					errors: [],
					accountsWithFetchErrors: [],
					fetchInterval: defaultFetchInterval,
					notes: allNotes,
					locallyUnreadNotes: updatedLocallyUnread,
				};
			}
			case 'CHANGE_AUTO_LOAD':
				return Object.assign({}, state, {
					isAutoLoadEnabled: action.isEnabled,
				});
			case 'MUTE_REPO':
				return { ...state, mutedRepos: [...state.mutedRepos, action.repo] };
			case 'UNMUTE_REPO':
				return {
					...state,
					mutedRepos: state.mutedRepos.filter(
						(repoName) => repoName !== action.repo
					),
				};
			case 'SET_FILTER_TYPE':
				return { ...state, filterType: action.filterType };
			case 'SET_SHOW_UNREAD_ONLY':
				return { ...state, showUnreadOnly: action.showUnreadOnly };
			case 'SET_HIDE_CLOSED':
				return { ...state, hideClosed: action.hideClosed };
			case 'SET_HIDE_LOW_PRIORITY':
				return { ...state, hideLowPriority: action.hideLowPriority };
			case 'SET_LOW_PRIORITY_ENABLED':
				return { ...state, isLowPriorityEnabled: action.isEnabled };
			case 'SET_LOW_PRIORITY_WINDOW_HOURS':
				if (!isValidLowPriorityWindowHours(action.hours)) {
					return state;
				}
				return { ...state, lowPriorityWindowHours: action.hours };
			case 'SET_GROUP_BY_REPO_ENABLED':
				return { ...state, isGroupByRepoEnabled: action.isEnabled };
			case 'SET_REPO_COLLAPSED': {
				const collapsedRepos = (state.collapsedRepos ?? []).filter(
					(repo) => repo !== action.repo
				);
				if (action.isCollapsed) {
					collapsedRepos.push(action.repo);
				}
				return { ...state, collapsedRepos };
			}
			case 'SET_LOW_PRIORITY_COLLAPSED':
				return { ...state, isLowPriorityCollapsed: action.isCollapsed };
			case 'SET_SNOOZED_COLLAPSED':
				return { ...state, isSnoozedCollapsed: action.isCollapsed };
			case 'SNOOZE_NOTE': {
				const noteId = getNoteId(action.note);
				const snooze = (note: Note): Note =>
					getNoteId(note) === noteId
						? {
								...note,
								gitnewsSeen: true,
								gitnewsSnooze: { snoozedAt: Date.now(), until: action.until },
							}
						: note;
				return {
					...state,
					notes: state.notes.map(snooze),
					// Locally unread notes are restored from these copies if GitHub stops
					// returning them, so they need the snooze too.
					locallyUnreadNotes: (state.locallyUnreadNotes ?? []).map(snooze),
				};
			}
			case 'UNSNOOZE_NOTE': {
				const noteId = getNoteId(action.note);
				const unsnooze = (note: Note): Note =>
					getNoteId(note) === noteId
						? { ...note, gitnewsSnooze: undefined }
						: note;
				return {
					...state,
					notes: state.notes.map(unsnooze),
					locallyUnreadNotes: (state.locallyUnreadNotes ?? []).map(unsnooze),
				};
			}
			case 'WAKE_SNOOZED_NOTES': {
				const isAwake = (note: Note) => isSnoozeOver(note, action.now);
				if (!state.notes.some(isAwake)) {
					return state;
				}
				// A note coming back from a snooze should get the user's attention
				// like a new one, so make it unseen.
				const wake = (note: Note): Note =>
					isAwake(note)
						? { ...note, gitnewsSnooze: undefined, gitnewsSeen: false }
						: note;
				return {
					...state,
					notes: state.notes.map(wake),
					locallyUnreadNotes: (state.locallyUnreadNotes ?? []).map(wake),
				};
			}
			case 'SET_DETECTED_MENTIONS_FILTER_ENABLED':
				return { ...state, isDetectedMentionsFilterEnabled: action.isEnabled };
			case 'SET_KEYBOARD_SHORTCUTS_ENABLED':
				return { ...state, isKeyboardShortcutsEnabled: action.isEnabled };
			case 'SET_MARK_READ_UNDO_ENABLED':
				return {
					...state,
					isMarkReadUndoEnabled: action.isEnabled,
					recentlyMarkedRead: action.isEnabled
						? state.recentlyMarkedRead
						: undefined,
				};
			case 'DISMISS_FEATURE_TIP': {
				const dismissedFeatureTips = state.dismissedFeatureTips ?? [];
				if (dismissedFeatureTips.includes(action.tipId)) {
					return state;
				}
				return {
					...state,
					dismissedFeatureTips: [...dismissedFeatureTips, action.tipId],
					lastFeatureTipDismissedAt: Date.now(),
				};
			}
			case 'RESET_FEATURE_TIPS':
				return {
					...state,
					dismissedFeatureTips: [],
					lastFeatureTipDismissedAt: false,
				};
			case 'SET_LOW_PRIORITY_TITLE_PATTERNS':
				return {
					...state,
					lowPriorityTitlePatterns: setPatternsForRepo(
						state.lowPriorityTitlePatterns ?? {},
						action.repo,
						action.patterns
					),
				};
			case 'SET_LOW_PRIORITY_COMMENT_PATTERNS':
				return {
					...state,
					lowPriorityCommentPatterns: setPatternsForRepo(
						state.lowPriorityCommentPatterns ?? {},
						action.repo,
						action.patterns
					),
				};
			case 'IMPORT_LOW_PRIORITY_PATTERNS':
				return {
					...state,
					lowPriorityTitlePatterns: mergePatternsByRepo(
						state.lowPriorityTitlePatterns ?? {},
						action.patterns.titlePatterns
					),
					lowPriorityCommentPatterns: mergePatternsByRepo(
						state.lowPriorityCommentPatterns ?? {},
						action.patterns.commentPatterns
					),
				};
		}
		return state;
	};
}

function withoutLowPriority(note: Note, state: AppReduxState): Note {
	// Read notes are never low priority, so look at how the note would be shown
	// once it is unread again.
	const automaticReason = getLowPriorityReason(
		{ ...note, unread: true, gitnewsPriorityOverride: undefined },
		getLowPriorityOptions(state)
	);
	if (automaticReason === 'dismissed') {
		// A normal priority would hide later activity that matches a pattern
		// too, so forget the dismissal instead.
		return {
			...note,
			gitnewsDismissedAt: undefined,
			gitnewsDismissedReason: undefined,
			gitnewsDismissedCommentUrl: undefined,
			gitnewsPriorityOverride: undefined,
		};
	}
	return {
		...note,
		gitnewsPriorityOverride: automaticReason
			? {
					priority: 'normal',
					reason: note.api?.notification?.reason,
					commentUrl: note.commentUrl,
				}
			: undefined,
	};
}

function setPatternsForRepo(
	patternsByRepo: Record<string, string[]>,
	repoName: string,
	nextPatterns: string[]
): Record<string, string[]> {
	const repo = repoName.trim().toLowerCase();
	const patterns = nextPatterns.filter((pattern) => pattern.trim() !== '');
	const { [repo]: _removed, ...otherRepos } = patternsByRepo;
	return patterns.length > 0 ? { ...otherRepos, [repo]: patterns } : otherRepos;
}

function mergePatternsByRepo(
	patternsByRepo: Record<string, string[]>,
	importedPatternsByRepo: Record<string, string[]>
): Record<string, string[]> {
	return Object.entries(importedPatternsByRepo).reduce(
		(merged, [repoName, patterns]) => {
			const repo = repoName.trim().toLowerCase();
			return setPatternsForRepo(
				merged,
				repo,
				Array.from(new Set([...(merged[repo] ?? []), ...patterns]))
			);
		},
		patternsByRepo
	);
}

export function muteRepo(repo: string): ActionMuteRepo {
	return { type: 'MUTE_REPO', repo };
}

export function unmuteRepo(repo: string): ActionUnmuteRepo {
	return { type: 'UNMUTE_REPO', repo };
}

export function setAccounts(accounts: AccountInfo[]): ActionSetAccounts {
	return { type: 'SET_ACCOUNTS', accounts };
}

export function markRead(
	token: string,
	note: Note,
	source?: MarkReadSource
): ActionMarkRead {
	return { type: 'MARK_NOTE_READ', token, note, source };
}

export function setKeyboardShortcutsEnabled(
	isEnabled: boolean
): ActionSetKeyboardShortcutsEnabled {
	return { type: 'SET_KEYBOARD_SHORTCUTS_ENABLED', isEnabled };
}

export function setMarkReadUndoEnabled(
	isEnabled: boolean
): ActionSetMarkReadUndoEnabled {
	return { type: 'SET_MARK_READ_UNDO_ENABLED', isEnabled };
}

export function undoMarkNotesRead(): ActionUndoMarkNotesRead {
	return { type: 'UNDO_MARK_NOTES_READ' };
}

export function dismissMarkedReadNotice(): ActionDismissMarkedReadNotice {
	return { type: 'DISMISS_MARKED_READ_NOTICE' };
}

export function markUnread(note: Note): ActionMarkUnread {
	return { type: 'MARK_NOTE_UNREAD', note };
}

export function setNotePriority(
	note: Note,
	priority?: NotePriorityOverride['priority']
): ActionSetNotePriority {
	return { type: 'SET_NOTE_PRIORITY', note, priority };
}

export function removeNoteLowPriority(note: Note): ActionRemoveNoteLowPriority {
	return { type: 'REMOVE_NOTE_LOW_PRIORITY', note };
}

export function unsubscribeNote(note: Note): ActionUnsubscribeNote {
	return { type: 'UNSUBSCRIBE_NOTE', note };
}

export function undoUnsubscribeNote(note: Note): ActionUndoUnsubscribeNote {
	return { type: 'UNDO_UNSUBSCRIBE_NOTE', note };
}

export function dismissUnsubscribedNotice(
	noteId: string
): ActionDismissUnsubscribedNotice {
	return { type: 'DISMISS_UNSUBSCRIBED_NOTICE', noteId };
}

export function clearErrors(): ActionClearErrors {
	return { type: 'CLEAR_ERRORS' };
}

export function markAllNotesSeen(): ActionMarkAllNotesSeen {
	return { type: 'MARK_ALL_NOTES_SEEN' };
}

export function initToken(token: string): ActionInitToken {
	return { type: 'SET_INITIAL_TOKEN', token };
}

export function initAccounts(accounts: AccountInfo[]): ActionInitSetAccounts {
	return { type: 'SET_INITIAL_ACCOUNTS', accounts };
}

export function selectAccount(account: AccountInfo): ActionSelectAccount {
	return { type: 'SELECT_ACCOUNT', account };
}

export function setIsDemoMode(isDemoMode: boolean): ActionSetDemoMode {
	return { type: 'SET_DEMO_MODE', isDemoMode };
}

export function setIsTokenInvalid(
	accountId: string,
	isInvalid: boolean
): ActionToggleTokenInvalid {
	return { type: 'SET_TOKEN_INVALID', accountId, isInvalid };
}

export function changeToOffline(): ActionChangeToOffline {
	return { type: 'OFFLINE' };
}

export function gotNotes(notes: Note[]): ActionGotNotes {
	return { type: 'NOTES_RETRIEVED', notes };
}

export function addConnectionError(error: string): ActionAddConnectionError {
	return { type: 'ADD_CONNECTION_ERROR', error };
}

export function addAccountFetchError(
	accountId: string
): ActionAddAccountFetchError {
	return { type: 'ADD_ACCOUNT_FETCH_ERROR', accountId };
}

export function setAccountMissingTokenScopes(
	accountId: string,
	missingScopes: string[]
): ActionSetAccountMissingTokenScopes {
	return { type: 'SET_ACCOUNT_MISSING_TOKEN_SCOPES', accountId, missingScopes };
}

export function fetchBegin(): ActionFetchBegin {
	return { type: 'FETCH_BEGIN' };
}

export function fetchDone(): ActionFetchEnd {
	return { type: 'FETCH_END' };
}

export function fetchNotifications() {
	return { type: 'GITNEWS_FETCH_NOTIFICATIONS' };
}

export function openUrl(
	url: string,
	noteToMarkRead?: { token: string; note: Note }
) {
	return { type: 'OPEN_URL', url, noteToMarkRead };
}

export function setIcon(icon: string) {
	return { type: 'SET_ICON', icon };
}

export function changeAutoLoad(isEnabled: boolean) {
	return { type: 'CHANGE_AUTO_LOAD', isEnabled };
}

export function scrollToTop() {
	return { type: 'SCROLL_TO_TOP' };
}

export function setFilterType(filterType: FilterType) {
	return { type: 'SET_FILTER_TYPE', filterType };
}

export function setShowUnreadOnly(showUnreadOnly: boolean) {
	return { type: 'SET_SHOW_UNREAD_ONLY', showUnreadOnly };
}

export function setHideClosed(hideClosed: boolean): ActionSetHideClosed {
	return { type: 'SET_HIDE_CLOSED', hideClosed };
}

export function setHideLowPriority(
	hideLowPriority: boolean
): ActionSetHideLowPriority {
	return { type: 'SET_HIDE_LOW_PRIORITY', hideLowPriority };
}

export function markAppHidden() {
	return { type: 'NOTE_APP_VISIBLE', visible: false };
}

export function markAppShown() {
	return { type: 'NOTE_APP_VISIBLE', visible: true };
}

export function setLowPriorityEnabled(
	isEnabled: boolean
): ActionSetLowPriorityEnabled {
	return { type: 'SET_LOW_PRIORITY_ENABLED', isEnabled };
}

export function setLowPriorityWindowHours(
	hours: number
): ActionSetLowPriorityWindowHours {
	return { type: 'SET_LOW_PRIORITY_WINDOW_HOURS', hours };
}

export function setGroupByRepoEnabled(
	isEnabled: boolean
): ActionSetGroupByRepoEnabled {
	return { type: 'SET_GROUP_BY_REPO_ENABLED', isEnabled };
}

export function setRepoCollapsed(
	repo: string,
	isCollapsed: boolean
): ActionSetRepoCollapsed {
	return { type: 'SET_REPO_COLLAPSED', repo, isCollapsed };
}

export function snoozeNote(note: Note, until?: number): ActionSnoozeNote {
	return { type: 'SNOOZE_NOTE', note, until };
}

export function unsnoozeNote(note: Note): ActionUnsnoozeNote {
	return { type: 'UNSNOOZE_NOTE', note };
}

export function wakeSnoozedNotes(now: number): ActionWakeSnoozedNotes {
	return { type: 'WAKE_SNOOZED_NOTES', now };
}

export function setSnoozedCollapsed(
	isCollapsed: boolean
): ActionSetSnoozedCollapsed {
	return { type: 'SET_SNOOZED_COLLAPSED', isCollapsed };
}

export function setLowPriorityCollapsed(
	isCollapsed: boolean
): ActionSetLowPriorityCollapsed {
	return { type: 'SET_LOW_PRIORITY_COLLAPSED', isCollapsed };
}

export function setDetectedMentionsFilterEnabled(
	isEnabled: boolean
): ActionSetDetectedMentionsFilterEnabled {
	return { type: 'SET_DETECTED_MENTIONS_FILTER_ENABLED', isEnabled };
}

export function dismissFeatureTip(
	tipId: FeatureTipId
): ActionDismissFeatureTip {
	return { type: 'DISMISS_FEATURE_TIP', tipId };
}

export function resetFeatureTips(): ActionResetFeatureTips {
	return { type: 'RESET_FEATURE_TIPS' };
}

/**
 * Replace the title patterns for a repo. Empty patterns are dropped, and a repo
 * with no patterns is removed.
 */
export function setLowPriorityTitlePatterns(
	repo: string,
	patterns: string[]
): ActionSetLowPriorityTitlePatterns {
	return { type: 'SET_LOW_PRIORITY_TITLE_PATTERNS', repo, patterns };
}

/**
 * Replace the comment patterns for a repo. Empty patterns are dropped, and a
 * repo with no patterns is removed.
 */
export function setLowPriorityCommentPatterns(
	repo: string,
	patterns: string[]
): ActionSetLowPriorityCommentPatterns {
	return { type: 'SET_LOW_PRIORITY_COMMENT_PATTERNS', repo, patterns };
}

/**
 * Add imported title and comment patterns to the existing ones. Patterns that
 * already exist are not duplicated.
 */
export function importLowPriorityPatterns(
	patterns: LowPriorityPatterns
): ActionImportLowPriorityPatterns {
	return { type: 'IMPORT_LOW_PRIORITY_PATTERNS', patterns };
}

export function toggleLogging(isLogging: boolean) {
	return { type: 'TOGGLE_LOGGING', isLogging };
}
