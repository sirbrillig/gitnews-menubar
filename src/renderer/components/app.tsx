import React from 'react';
import { connect } from 'react-redux';
import debugFactory from 'debug';
import Header from '../components/header';
import ErrorsArea from '../components/errors-area';
import MainPane from '../components/main-pane';
import {
	PANE_CONFIG,
	PANE_NOTIFICATIONS,
	PANE_MUTED_REPOS,
	PANE_ACCOUNTS,
	PANE_ACCOUNT_EDIT,
	PANE_LOW_PRIORITY_TITLES,
	PANE_LIST_SETTINGS,
	PANE_ABOUT,
} from '../lib/constants';
import Poller from '../lib/poller';
import {
	getSecondsUntilNextFetch,
	isNoteLowPriority,
	getLowPriorityOptions,
	isSnoozeOver,
} from '../lib/helpers';
import {
	markRead,
	markUnread,
	unsubscribeNote,
	clearErrors,
	fetchNotifications,
	openUrl,
	setIcon,
	changeAutoLoad,
	muteRepo,
	unmuteRepo,
	setFilterType,
	toggleLogging,
	setShowUnreadOnly,
	wakeSnoozedNotes,
} from '../lib/reducer';
import SearchNotifications from './search-notifications';
import doesNoteMatchFilter, { NoteFilter } from '../lib/does-note-match-filter';
import {
	Note,
	AppReduxState,
	LowPriorityTitlePatterns,
	LowPriorityCommentPatterns,
	AppPane,
	OpenUrl,
	MarkRead,
	MarkUnread,
	ChangeAutoload,
	MuteRepo,
	UnmuteRepo,
	UnsubscribeNote,
	FilterType,
	IconType,
	LeaveGuard,
} from '../types';

const debug = debugFactory('gitnews-menubar');

interface AppConnectedProps {
	notes: Note[];
	mutedRepos: string[];
	offline: boolean;
	errors: string[];
	accountsWithFetchErrors: string[];
	token: string | undefined;
	lastSuccessfulCheck: number | false;
	fetchingInProgress: boolean;
	lastChecked: number | false;
	fetchInterval: number;
	isAutoLoadEnabled: boolean;
	filterType: FilterType;
	isDetectedMentionsFilterEnabled: boolean;
	hideClosed: boolean;
	hideLowPriority: boolean;
	appVisible: boolean;
	isLogging: boolean;
	isTokenInvalid: boolean;
	showUnreadOnly: boolean;
	isLowPriorityEnabled: boolean;
	lowPriorityTitlePatterns: LowPriorityTitlePatterns;
	lowPriorityCommentPatterns: LowPriorityCommentPatterns;
	lowPriorityWindowHours: number;
	hasAccounts: boolean;
}

interface AppConnectedActions {
	setIcon: (icon: IconType) => void;
	openUrl: OpenUrl;
	fetchNotifications: () => void;
	markRead: MarkRead;
	markUnread: MarkUnread;
	unsubscribeNote: UnsubscribeNote;
	clearErrors: () => void;
	changeAutoLoad: ChangeAutoload;
	muteRepo: MuteRepo;
	unmuteRepo: UnmuteRepo;
	setFilterType: (type: FilterType) => void;
	toggleLogging: (newValue: boolean) => void;
	setShowUnreadOnly: (value: boolean) => void;
	wakeSnoozedNotes: (now: number) => void;
}

interface AppProvidedProps {
	quitApp: () => void;
	getVersion: () => Promise<string>;
}

type AppProps = AppConnectedProps & AppConnectedActions & AppProvidedProps;

interface AppState {
	currentPane: AppPane;
	searchValue: string;
	isMultiOpenMode: boolean;
}

class App extends React.Component<AppProps, AppState> {
	fetcher: Poller;
	leaveGuard: LeaveGuard | null = null;

	setLeaveGuard = (guard: LeaveGuard | null) => {
		this.leaveGuard = guard;
	};

	constructor(props: AppProps) {
		super(props);
		const shouldComponentPoll = () =>
			getSecondsUntilNextFetch(
				this.props.lastChecked,
				this.props.fetchInterval
			) < 1;
		const pollFunction = () => {
			const now = Date.now();
			if (this.props.notes.some((note) => isSnoozeOver(note, now))) {
				this.props.wakeSnoozedNotes(now);
			}
			// Don't fetch while multi-select mode is active
			if (!this.state.isMultiOpenMode && shouldComponentPoll()) {
				this.props.fetchNotifications();
			}
			return true;
		};
		this.fetcher = new Poller({ pollFunction });
		this.state = {
			currentPane: PANE_NOTIFICATIONS,
			searchValue: '',
			isMultiOpenMode: false,
		};
	}

	componentDidMount() {
		debug('App mounted');
		this.fetcher.begin();
	}

	componentWillUnmount() {
		this.fetcher.end();
	}

	getUnmutedNotifications() {
		return this.props.notes.filter(
			(note) => !this.props.mutedRepos.includes(note.repositoryFullName)
		);
	}

	getReadNotifications() {
		const notes = this.props.notes.filter((note) => {
			if (!note.unread && !note.gitnewsMarkedUnread) {
				return true;
			}
			// We have to include muted repo notifications somewhere, so we'll show
			// them with read notifications. That way they won't clutter new notes or
			// show any alert icons.
			if (this.props.mutedRepos.includes(note.repositoryFullName)) {
				return true;
			}
			return false;
		});
		return notes.sort(
			(a, b) => (b.gitnewsOpenedAt ?? 0) - (a.gitnewsOpenedAt ?? 0)
		);
	}

	getUnreadNotificationsIncludingSnoozed() {
		return this.getUnmutedNotifications().filter(
			(note) => note.unread || note.gitnewsMarkedUnread
		);
	}

	getUnreadNotifications() {
		const unread = this.getUnreadNotificationsIncludingSnoozed().filter(
			(note) => !note.gitnewsSnooze
		);
		// Low priority notes go below all other unread notes.
		return [
			...unread.filter((note) => !this.isLowPriority(note)),
			...unread.filter((note) => this.isLowPriority(note)),
		];
	}

	getSnoozedNotifications() {
		// The snoozes ending soonest first, then those that only end with new
		// activity.
		return this.getUnreadNotificationsIncludingSnoozed()
			.filter((note) => note.gitnewsSnooze)
			.sort(
				(a, b) =>
					(a.gitnewsSnooze?.until ?? Infinity) -
					(b.gitnewsSnooze?.until ?? Infinity)
			);
	}

	isLowPriority(note: Note) {
		return isNoteLowPriority(note, getLowPriorityOptions(this.props));
	}

	getUnseenNotifications() {
		// Low priority notes should not trigger the "unseen" icon.
		return this.getUnreadNotifications().filter(
			(note) => !note.gitnewsSeen && !this.isLowPriority(note)
		);
	}

	getNextIcon({
		offline,
		errors,
		accountsWithFetchErrors,
		unseenNotes,
		unreadNotes,
		noteFilter,
	}: {
		offline: boolean;
		errors: string[];
		accountsWithFetchErrors: string[];
		unseenNotes: Note[];
		unreadNotes: Note[];
		noteFilter: NoteFilter;
	}) {
		if (errors.length || accountsWithFetchErrors.length) {
			return 'error';
		}
		const unseenNotesFiltered = unseenNotes.filter((note) =>
			doesNoteMatchFilter(note, noteFilter)
		);
		if (unseenNotesFiltered.length) {
			return 'unseen';
		}
		const unreadNotesFiltered = unreadNotes.filter((note) =>
			doesNoteMatchFilter(note, noteFilter)
		);
		if (unreadNotesFiltered.some((note) => !this.isLowPriority(note))) {
			return 'unread';
		}
		if (unreadNotesFiltered.length) {
			return 'unread-low';
		}
		if (offline) {
			return 'offline';
		}
		return 'normal';
	}

	setMultiOpenMode = (isActive: boolean) => {
		this.setState({ isMultiOpenMode: isActive });
	};

	render() {
		const {
			offline,
			isTokenInvalid,
			errors,
			accountsWithFetchErrors,
			token,
			lastSuccessfulCheck,
			getVersion,
			fetchingInProgress,
			hasAccounts,
		} = this.props;
		const newNotes = this.getUnreadNotifications();
		const readNotes = this.props.showUnreadOnly
			? []
			: this.getReadNotifications();
		const unseenNotes = this.getUnseenNotifications();
		const snoozedNotes = this.getSnoozedNotifications();
		const nextIcon = this.getNextIcon({
			offline,
			errors,
			accountsWithFetchErrors,
			unseenNotes,
			unreadNotes: newNotes,
			noteFilter: {
				filterType: this.props.filterType,
				includeDetectedMentions: this.props.isDetectedMentionsFilterEnabled,
				hideClosed: this.props.hideClosed,
				hideLowPriority: this.props.hideLowPriority,
				lowPriorityOptions: getLowPriorityOptions(this.props),
			},
		});

		debug('sending set-icon', nextIcon);
		this.props.setIcon(nextIcon);

		const { currentPane } = this.state;
		const showConfig = () => this.setState({ currentPane: PANE_CONFIG });
		const showAccounts = () => this.setState({ currentPane: PANE_ACCOUNTS });
		const showAccountEdit = () =>
			this.setState({ currentPane: PANE_ACCOUNT_EDIT });
		const showMutedReposList = () =>
			this.setState({ currentPane: PANE_MUTED_REPOS });
		const showLowPriorityTitles = () =>
			this.setState({ currentPane: PANE_LOW_PRIORITY_TITLES });
		const showListSettings = () =>
			this.setState({ currentPane: PANE_LIST_SETTINGS });
		const showAbout = () => this.setState({ currentPane: PANE_ABOUT });
		const setSearchTo = (value: string) =>
			this.setState({ searchValue: value });

		// The pane that the back button returns to from each pane.
		const parentPanes: Partial<Record<AppPane, AppPane>> = {
			[PANE_CONFIG]: PANE_NOTIFICATIONS,
			[PANE_ACCOUNTS]: PANE_CONFIG,
			[PANE_ACCOUNT_EDIT]: PANE_ACCOUNTS,
			[PANE_LIST_SETTINGS]: PANE_CONFIG,
			[PANE_ABOUT]: PANE_CONFIG,
			[PANE_MUTED_REPOS]: PANE_LIST_SETTINGS,
			[PANE_LOW_PRIORITY_TITLES]: PANE_LIST_SETTINGS,
		};
		const parentPane = parentPanes[currentPane];
		const showBackButton = hasAccounts && Boolean(parentPane);
		const onBack = () => {
			if (this.leaveGuard && !this.leaveGuard()) {
				return;
			}
			this.setState({ currentPane: parentPane ?? PANE_NOTIFICATIONS });
		};

		const headerOnClickConfig = (() => {
			if (hasAccounts && currentPane === PANE_NOTIFICATIONS) {
				return showConfig;
			}
			return undefined;
		})();

		return (
			<main className={currentPane}>
				<Header
					offline={offline}
					isTokenInvalid={isTokenInvalid}
					fetchNotifications={this.props.fetchNotifications}
					lastSuccessfulCheck={lastSuccessfulCheck}
					lastChecked={this.props.lastChecked}
					fetchInterval={this.props.fetchInterval}
					showConfig={headerOnClickConfig}
					hideConfig={showBackButton ? onBack : undefined}
					fetchingInProgress={fetchingInProgress}
					filterType={this.props.filterType}
					setFilterType={this.props.setFilterType}
					currentPane={currentPane}
					showUnreadOnly={this.props.showUnreadOnly}
					setShowUnreadOnly={this.props.setShowUnreadOnly}
				>
					{currentPane === PANE_NOTIFICATIONS && (
						<SearchNotifications
							searchValue={this.state.searchValue}
							setSearchTo={setSearchTo}
						/>
					)}
				</Header>
				<ErrorsArea errors={errors} clearErrors={this.props.clearErrors} />
				<div className="main-pane-scroll">
					<MainPane
						token={token ?? ''}
						isTokenInvalid={isTokenInvalid}
						currentPane={currentPane}
						getVersion={getVersion}
						newNotes={newNotes}
						readNotes={readNotes}
						snoozedNotes={snoozedNotes}
						lastSuccessfulCheck={lastSuccessfulCheck}
						fetchingInProgress={fetchingInProgress}
						openUrl={this.props.openUrl}
						quitApp={this.props.quitApp}
						showAccounts={showAccounts}
						showAccountEdit={showAccountEdit}
						markRead={this.props.markRead}
						markUnread={this.props.markUnread}
						unsubscribeNote={this.props.unsubscribeNote}
						isAutoLoadEnabled={this.props.isAutoLoadEnabled}
						changeAutoLoad={this.props.changeAutoLoad}
						muteRepo={this.props.muteRepo}
						unmuteRepo={this.props.unmuteRepo}
						mutedRepos={this.props.mutedRepos}
						showMutedReposList={showMutedReposList}
						showLowPriorityTitles={showLowPriorityTitles}
						showListSettings={showListSettings}
						showAbout={showAbout}
						searchValue={this.state.searchValue}
						clearSearch={() => setSearchTo('')}
						filterType={this.props.filterType}
						appVisible={this.props.appVisible}
						isLogging={this.props.isLogging}
						toggleLogging={this.props.toggleLogging}
						isMultiOpenMode={this.state.isMultiOpenMode}
						setMultiOpenMode={this.setMultiOpenMode}
						setLeaveGuard={this.setLeaveGuard}
					/>
				</div>
			</main>
		);
	}
}

function mapStateToProps(state: AppReduxState): AppConnectedProps {
	return {
		notes: state.notes,
		mutedRepos: state.mutedRepos,
		offline: state.offline,
		errors: state.errors,
		accountsWithFetchErrors: state.accountsWithFetchErrors,
		token: state.token,
		lastSuccessfulCheck: state.lastSuccessfulCheck,
		fetchingInProgress: state.fetchingInProgress,
		lastChecked: state.lastChecked,
		fetchInterval: state.fetchInterval,
		isAutoLoadEnabled: state.isAutoLoadEnabled,
		filterType: state.filterType,
		isDetectedMentionsFilterEnabled: state.isDetectedMentionsFilterEnabled,
		hideClosed: state.hideClosed ?? false,
		hideLowPriority: state.hideLowPriority ?? false,
		appVisible: state.appVisible,
		isLogging: state.isLogging,
		isTokenInvalid: state.isTokenInvalid,
		showUnreadOnly: state.showUnreadOnly,
		isLowPriorityEnabled: state.isLowPriorityEnabled,
		lowPriorityTitlePatterns: state.lowPriorityTitlePatterns,
		lowPriorityCommentPatterns: state.lowPriorityCommentPatterns,
		lowPriorityWindowHours: state.lowPriorityWindowHours,
		hasAccounts: state.accounts.length > 0 || Boolean(state.token),
	};
}

const actions = {
	markRead,
	markUnread,
	unsubscribeNote,
	clearErrors,
	fetchNotifications,
	openUrl,
	setIcon,
	changeAutoLoad,
	muteRepo,
	unmuteRepo,
	setFilterType,
	toggleLogging,
	setShowUnreadOnly,
	wakeSnoozedNotes,
};

export default connect(mapStateToProps, actions)(App);
