import {
	PANE_CONFIG,
	PANE_NOTIFICATIONS,
	PANE_MUTED_REPOS,
	PANE_ACCOUNTS,
	PANE_ACCOUNT_EDIT,
	PANE_LOW_PRIORITY_TITLES,
	PANE_LIST_SETTINGS,
	PANE_ABOUT,
} from './lib/constants';
import type {
	NoteReason,
	Note,
	AccountInfo,
	BasicNote,
	FetchErrorObject,
	ContextMenuItem,
	NotePriorityOverride,
	NoteSnooze,
	AppUpdate,
	ContextMenuPosition,
} from '../shared-types';

export type {
	NoteReason,
	Note,
	AccountInfo,
	BasicNote,
	FetchErrorObject,
	ContextMenuItem,
	NotePriorityOverride,
	NoteSnooze,
	AppUpdate,
	ContextMenuPosition,
};

export type FilterType = NoteReason | 'all';

/**
 * Regular expressions, keyed by lowercase repository full name, which mark a
 * note in that repository as low priority if they match its title.
 */
export type LowPriorityTitlePatterns = Record<string, string[]>;

/**
 * Regular expressions, keyed by lowercase repository full name, which mark a
 * note in that repository as low priority if they match the plain text of its
 * latest comment (or review).
 */
export type LowPriorityCommentPatterns = Record<string, string[]>;

/**
 * The low priority patterns as they are exported to or imported from a file.
 */
export interface LowPriorityPatterns {
	titlePatterns: LowPriorityTitlePatterns;
	commentPatterns: LowPriorityCommentPatterns;
}

export interface AppReduxState {
	token: undefined | string;
	notes: Note[];
	errors: string[];
	accountsWithFetchErrors: string[];

	/**
	 * The token scopes that each account is missing, keyed by account ID.
	 */
	accountsMissingTokenScopes: Record<string, string[]>;
	mutedRepos: string[];
	fetchingInProgress: boolean;
	lastChecked: false | number;
	lastSuccessfulCheck: false | number;
	fetchingStartedAt: false | number;
	fetchInterval: number;
	fetchRetryCount: number;
	offline: boolean;
	isAutoLoadEnabled: boolean;
	filterType: FilterType;
	appVisible: boolean;
	/**
	 * Notes that were unseen when the app was last opened, so they can be
	 * highlighted after opening the app marks them seen.
	 */
	newSinceOpenNoteIds: string[];
	isDemoMode: boolean;
	isLogging: boolean;
	isTokenInvalid: boolean;
	accounts: AccountInfo[];
	selectedAccount: AccountInfo | undefined;
	locallyUnreadNotes: Note[];
	showUnreadOnly: boolean;
	hideClosed: boolean;
	hideLowPriority: boolean;
	recentlyUnsubscribed: RecentlyUnsubscribedNote[];
	/**
	 * Notes recently marked read without being opened, so it can be undone.
	 */
	recentlyMarkedRead: RecentlyMarkedRead | undefined;
	isLowPriorityEnabled: boolean;
	lowPriorityTitlePatterns: LowPriorityTitlePatterns;
	lowPriorityCommentPatterns: LowPriorityCommentPatterns;
	lowPriorityWindowHours: number;
	isGroupByRepoEnabled: boolean;
	/**
	 * Repos whose group is collapsed when grouping notes by repo.
	 */
	collapsedRepos: string[];
	isLowPriorityCollapsed: boolean;
	isSnoozedCollapsed: boolean;
	isDetectedMentionsFilterEnabled: boolean;
	isMarkReadUndoEnabled: boolean;
	isKeyboardShortcutsEnabled: boolean;
	dismissedFeatureTips: FeatureTipId[];
	lastFeatureTipDismissedAt: false | number;
}

/**
 * One-time tips shown in the list to suggest settings that are off by default.
 */
export type FeatureTipId = 'low-priority' | 'group-by-repo';

export interface RecentlyMarkedRead {
	/**
	 * Copies of the notes from before they were marked read.
	 */
	notes: Note[];

	/**
	 * When the most recent of the notes was marked read.
	 */
	markedReadAt: number;
}

export interface RecentlyUnsubscribedNote {
	note: Note;
	unsubscribedAt: number;
}

export type ActionMuteRepo = { type: 'MUTE_REPO'; repo: string };
export type ActionUnmuteRepo = { type: 'UNMUTE_REPO'; repo: string };
/**
 * - open: the note was opened.
 * - dismiss: marked read without opening it.
 * - dismiss-keep-priority: marked read without opening it, but treated like
 *   opening it so the next update is not shown as a minor follow-up.
 */
export type MarkReadSource = 'open' | 'dismiss' | 'dismiss-keep-priority';
export type ActionMarkRead = {
	type: 'MARK_NOTE_READ';
	token: string;
	note: Note;
	source?: MarkReadSource;
};
export type ActionMarkUnread = { type: 'MARK_NOTE_UNREAD'; note: Note };
export type ActionSetKeyboardShortcutsEnabled = {
	type: 'SET_KEYBOARD_SHORTCUTS_ENABLED';
	isEnabled: boolean;
};
export type ActionSetMarkReadUndoEnabled = {
	type: 'SET_MARK_READ_UNDO_ENABLED';
	isEnabled: boolean;
};
export type ActionUndoMarkNotesRead = { type: 'UNDO_MARK_NOTES_READ' };
export type ActionDismissMarkedReadNotice = {
	type: 'DISMISS_MARKED_READ_NOTICE';
};
export type ActionSetNotePriority = {
	type: 'SET_NOTE_PRIORITY';
	note: Note;
	/**
	 * The priority chosen by the user, or undefined to go back to the
	 * automatic low priority rules.
	 */
	priority?: NotePriorityOverride['priority'];
};
/**
 * Undo whatever makes the note low priority: if it is low priority only because
 * it was dismissed, forget the dismissal (as if it had been marked read without
 * de-prioritizing updates) so that later activity is judged by the other rules;
 * otherwise set its priority to normal.
 */
export type ActionRemoveNoteLowPriority = {
	type: 'REMOVE_NOTE_LOW_PRIORITY';
	note: Note;
};
export type ActionUnsubscribeNote = { type: 'UNSUBSCRIBE_NOTE'; note: Note };
export type ActionUndoUnsubscribeNote = {
	type: 'UNDO_UNSUBSCRIBE_NOTE';
	note: Note;
};
export type ActionDismissUnsubscribedNotice = {
	type: 'DISMISS_UNSUBSCRIBED_NOTICE';
	noteId: string;
};
export type ActionClearErrors = { type: 'CLEAR_ERRORS' };
export type ActionMarkAllNotesSeen = { type: 'MARK_ALL_NOTES_SEEN' };
export type ActionInitToken = { type: 'SET_INITIAL_TOKEN'; token: string };
export type ActionSelectAccount = {
	type: 'SELECT_ACCOUNT';
	account: AccountInfo;
};
export type ActionInitSetAccounts = {
	type: 'SET_INITIAL_ACCOUNTS';
	accounts: AccountInfo[];
};
export type ActionSetAccounts = {
	type: 'SET_ACCOUNTS';
	accounts: AccountInfo[];
};
export type ActionToggleTokenInvalid = {
	type: 'SET_TOKEN_INVALID';
	accountId: string;
	isInvalid: boolean;
};
export type ActionToggleLogging = {
	type: 'TOGGLE_LOGGING';
	isLogging: boolean;
};
export type ActionSetLowPriorityEnabled = {
	type: 'SET_LOW_PRIORITY_ENABLED';
	isEnabled: boolean;
};
export type ActionSetLowPriorityWindowHours = {
	type: 'SET_LOW_PRIORITY_WINDOW_HOURS';
	hours: number;
};
export type ActionSetGroupByRepoEnabled = {
	type: 'SET_GROUP_BY_REPO_ENABLED';
	isEnabled: boolean;
};
export type ActionSetRepoCollapsed = {
	type: 'SET_REPO_COLLAPSED';
	repo: string;
	isCollapsed: boolean;
};
export type ActionSnoozeNote = {
	type: 'SNOOZE_NOTE';
	note: Note;
	/**
	 * When the snooze ends, or undefined to snooze until new activity.
	 */
	until?: number;
};
export type ActionUnsnoozeNote = { type: 'UNSNOOZE_NOTE'; note: Note };
/**
 * End every snooze whose time has passed.
 */
export type ActionWakeSnoozedNotes = {
	type: 'WAKE_SNOOZED_NOTES';
	now: number;
};
export type ActionSetSnoozedCollapsed = {
	type: 'SET_SNOOZED_COLLAPSED';
	isCollapsed: boolean;
};
export type ActionSetLowPriorityCollapsed = {
	type: 'SET_LOW_PRIORITY_COLLAPSED';
	isCollapsed: boolean;
};
export type ActionSetDetectedMentionsFilterEnabled = {
	type: 'SET_DETECTED_MENTIONS_FILTER_ENABLED';
	isEnabled: boolean;
};
export type ActionSetLowPriorityTitlePatterns = {
	type: 'SET_LOW_PRIORITY_TITLE_PATTERNS';
	repo: string;
	patterns: string[];
};
export type ActionSetLowPriorityCommentPatterns = {
	type: 'SET_LOW_PRIORITY_COMMENT_PATTERNS';
	repo: string;
	patterns: string[];
};
export type ActionImportLowPriorityPatterns = {
	type: 'IMPORT_LOW_PRIORITY_PATTERNS';
	patterns: LowPriorityPatterns;
};
export type ActionDismissFeatureTip = {
	type: 'DISMISS_FEATURE_TIP';
	tipId: FeatureTipId;
};
export type ActionResetFeatureTips = { type: 'RESET_FEATURE_TIPS' };
export type ActionChangeToOffline = { type: 'OFFLINE' };
export type ActionGotNotes = { type: 'NOTES_RETRIEVED'; notes: Note[] };
export type ActionAddConnectionError = {
	type: 'ADD_CONNECTION_ERROR';
	error: string;
};
export type ActionAddAccountFetchError = {
	type: 'ADD_ACCOUNT_FETCH_ERROR';
	accountId: string;
};
export type ActionSetAccountMissingTokenScopes = {
	type: 'SET_ACCOUNT_MISSING_TOKEN_SCOPES';
	accountId: string;
	missingScopes: string[];
};
export type ActionFetchBegin = { type: 'FETCH_BEGIN' };
export type ActionFetchEnd = { type: 'FETCH_END' };
export type ActionFetchNotifications = { type: 'GITNEWS_FETCH_NOTIFICATIONS' };
export type ActionOpenUrl = {
	type: 'OPEN_URL';
	url: string;
	options?: Electron.OpenExternalOptions;
	noteToMarkRead?: { token: string; note: Note };
};
export type ActionSetIcon = { type: 'SET_ICON'; icon: IconType };
export type ActionChangeAutoLoad = {
	type: 'CHANGE_AUTO_LOAD';
	isEnabled: boolean;
};
export type ActionScrollToTop = { type: 'SCROLL_TO_TOP' };
export type ActionSetFilterType = {
	type: 'SET_FILTER_TYPE';
	filterType: FilterType;
};
export type ActionSetShowUnreadOnly = {
	type: 'SET_SHOW_UNREAD_ONLY';
	showUnreadOnly: boolean;
};
export type ActionSetHideClosed = {
	type: 'SET_HIDE_CLOSED';
	hideClosed: boolean;
};
export type ActionSetHideLowPriority = {
	type: 'SET_HIDE_LOW_PRIORITY';
	hideLowPriority: boolean;
};
export type MarkAppHidden = { type: 'NOTE_APP_VISIBLE'; visible: false };
export type MarkAppShown = { type: 'NOTE_APP_VISIBLE'; visible: true };
export type ActionSetDemoMode = { type: 'SET_DEMO_MODE'; isDemoMode: boolean };

export type AppReduxAction =
	| ActionInitSetAccounts
	| ActionSelectAccount
	| ActionMuteRepo
	| ActionUnmuteRepo
	| ActionMarkRead
	| ActionMarkUnread
	| ActionUndoMarkNotesRead
	| ActionSetMarkReadUndoEnabled
	| ActionSetKeyboardShortcutsEnabled
	| ActionDismissMarkedReadNotice
	| ActionUnsubscribeNote
	| ActionUndoUnsubscribeNote
	| ActionDismissUnsubscribedNotice
	| ActionClearErrors
	| ActionMarkAllNotesSeen
	| ActionSetAccounts
	| ActionInitToken
	| ActionChangeToOffline
	| ActionGotNotes
	| ActionAddConnectionError
	| ActionAddAccountFetchError
	| ActionSetAccountMissingTokenScopes
	| ActionFetchBegin
	| ActionFetchEnd
	| ActionFetchNotifications
	| ActionOpenUrl
	| ActionSetIcon
	| ActionChangeAutoLoad
	| ActionScrollToTop
	| ActionSetFilterType
	| ActionSetShowUnreadOnly
	| ActionSetHideClosed
	| ActionSetHideLowPriority
	| MarkAppHidden
	| MarkAppShown
	| ActionSetDemoMode
	| ActionToggleTokenInvalid
	| ActionToggleLogging
	| ActionSetLowPriorityEnabled
	| ActionSetLowPriorityTitlePatterns
	| ActionSetLowPriorityCommentPatterns
	| ActionImportLowPriorityPatterns
	| ActionSetLowPriorityWindowHours
	| ActionSetNotePriority
	| ActionRemoveNoteLowPriority
	| ActionSetGroupByRepoEnabled
	| ActionSetRepoCollapsed
	| ActionSetLowPriorityCollapsed
	| ActionSnoozeNote
	| ActionUnsnoozeNote
	| ActionWakeSnoozedNotes
	| ActionSetSnoozedCollapsed
	| ActionSetDetectedMentionsFilterEnabled
	| ActionDismissFeatureTip
	| ActionResetFeatureTips;

export type OpenUrl = (
	url: string,
	noteToMarkRead?: { token: string; note: Note }
) => void;

export type MarkRead = (
	token: string,
	note: Note,
	source?: MarkReadSource
) => void;

export type MarkUnread = (note: Note) => void;

export type UnsubscribeNote = (note: Note) => void;

export type SetNotePriority = (
	note: Note,
	priority?: NotePriorityOverride['priority']
) => void;

export type ChangeAutoload = (isEnabled: boolean) => void;

export type MuteRepo = (repo: string) => void;

export type UnmuteRepo = (repo: string) => void;

export type IconType =
	| 'normal'
	| 'unseen'
	| 'unread'
	| 'unread-low'
	| 'offline'
	| 'error';

export type QueuedAction = 'open' | 'markRead' | 'markUnread';

export type AppPane =
	| typeof PANE_ACCOUNTS
	| typeof PANE_ACCOUNT_EDIT
	| typeof PANE_NOTIFICATIONS
	| typeof PANE_CONFIG
	| typeof PANE_MUTED_REPOS
	| typeof PANE_LOW_PRIORITY_TITLES
	| typeof PANE_LIST_SETTINGS
	| typeof PANE_ABOUT;

export interface MainBridge {
	quitApp: () => void;
	logMessage: (message: string, level: 'info' | 'warn' | 'error') => void;
	toggleLogging: (isLogging: boolean) => void;
	toggleAutoLaunch: (isEnabled: boolean) => void;
	openUrl: (url: string) => Promise<{ error: string } | undefined>;
	setIcon: (nextIcon: IconType) => void;
	onHide: (callback: () => void) => void;
	onShow: (callback: () => void) => void;
	onClick: (callback: () => void) => void;
	getToken: () => Promise<string>;
	getVersion: () => Promise<string>;
	listBasicNotificationsForAccount: (
		account: AccountInfo
	) => Promise<BasicNote[] | { error: FetchErrorObject }>;
	enrichNotificationsForAccount: (
		account: AccountInfo,
		basicNotes: BasicNote[]
	) => Promise<Note[] | { error: FetchErrorObject }>;
	getMissingTokenScopes: (account: AccountInfo) => Promise<string[]>;
	markNotificationRead: (note: Note, account: AccountInfo) => void;
	unsubscribeNotification: (note: Note, account: AccountInfo) => void;
	resubscribeNotification: (note: Note, account: AccountInfo) => void;
	isDemoMode: () => Promise<boolean>;
	isAutoLaunchEnabled: () => Promise<boolean>;
	saveAccounts: (accounts: AccountInfo[]) => void;
	getAccounts: () => Promise<AccountInfo[]>;
	getAppStateItem: (key: string) => Promise<string | null>;
	setAppStateItem: (key: string, value: string) => Promise<void>;
	removeAppStateItem: (key: string) => Promise<void>;
	/**
	 * Show a native context menu and resolve with the `id` of the chosen item,
	 * or null if the menu was closed without choosing one.
	 */
	/**
	 * Show a menu at the position, or at the mouse if there is none, and
	 * resolve with the chosen item's id, or null if nothing was chosen.
	 */
	showContextMenu: (
		items: ContextMenuItem[],
		position?: ContextMenuPosition
	) => Promise<string | null>;
	/**
	 * Ask the user where to save the exported low priority patterns and write
	 * them there. Resolves with false if the user cancels.
	 */
	exportLowPriorityPatterns: (contents: string) => Promise<boolean>;
	/**
	 * Ask the user for a file of low priority patterns and resolve with its
	 * contents, or null if the user cancels.
	 */
	importLowPriorityPatterns: () => Promise<string | null>;
	/**
	 * Resolve with the newest release this app can update to, or null if it is
	 * already up to date or update checking is turned off.
	 */
	checkForAppUpdate: () => Promise<AppUpdate | null>;
	/**
	 * Download the update found by `checkForAppUpdate()` and resolve when it is
	 * ready to install.
	 */
	downloadAppUpdate: () => Promise<{ error: string } | undefined>;
	installAppUpdate: () => void;
	isUpdateCheckEnabled: () => Promise<boolean>;
	setUpdateCheckEnabled: (isEnabled: boolean) => Promise<void>;
	isBetaUpdatesEnabled: () => Promise<boolean>;
	setBetaUpdatesEnabled: (isEnabled: boolean) => Promise<void>;
	isPublicAvatarMatchEnabled: () => Promise<boolean>;
	setPublicAvatarMatchEnabled: (isEnabled: boolean) => Promise<void>;
	/**
	 * The accelerator for the global shortcut that shows and hides the app, or
	 * an empty string if there is none.
	 */
	getOpenShortcut: () => Promise<string>;
	/**
	 * Replace the global shortcut, or remove it with an empty string. Resolves
	 * with false if it could not be registered, eg: because another app uses
	 * it, in which case the previous shortcut is kept.
	 */
	setOpenShortcut: (accelerator: string) => Promise<boolean>;
	/**
	 * Turn off the global shortcut while a new one is being recorded.
	 */
	pauseOpenShortcut: (isPaused: boolean) => Promise<void>;
}

export type UnknownFetchError = FetchErrorObject | string;

declare global {
	interface Window {
		electronApi: MainBridge;
	}
}

/**
 * Called before leaving a pane with the back button. Returns false to stay on
 * the pane (eg: to confirm discarding unsaved changes first).
 */
export type LeaveGuard = () => boolean;
