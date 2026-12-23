import React from 'react';
import Gridicon from 'gridicons';
import debugFactory from 'debug';
import { useDispatch, useSelector } from 'react-redux';
import Notification from '../components/notification';
import UndoNotices from '../components/undo-notices';
import FeatureTip from '../components/feature-tip';
import ActiveFiltersBar from '../components/active-filters-bar';
import {
	getNoteId,
	getLowPriorityOptions,
	isNoteLowPriority,
	groupNotesByRepo,
} from '../lib/helpers';
import {
	dismissFeatureTip,
	setGroupByRepoEnabled,
	setLowPriorityEnabled,
	setRepoCollapsed,
	setLowPriorityCollapsed,
	setSnoozedCollapsed,
} from '../lib/reducer';
import { getFeatureTip } from '../lib/feature-tips';
import {
	getListCommand,
	getSelectionAfterLeaving,
	moveSelection,
	NoteCommands,
} from '../lib/list-shortcuts';
import { runWithViewTransition } from '../lib/view-transitions';
import { useGetGitnewsUpdate, UpdateStatus } from '../lib/updates';
import doesNoteMatchFilter, { NoteFilter } from '../lib/does-note-match-filter';
import {
	AppReduxState,
	AppUpdate,
	FeatureTipId,
	FilterType,
	MarkRead,
	MarkUnread,
	MuteRepo,
	Note,
	OpenUrl,
	UnmuteRepo,
	UnsubscribeNote,
	QueuedAction,
} from '../types';

const debug = debugFactory('gitnews-menubar');

function NoNotificationsIcon({ children }: { children: React.ReactNode }) {
	return (
		<div>
			<Gridicon
				icon="checkmark-circle"
				size={36}
				className="no-notifications-icon"
			/>
			{children}
		</div>
	);
}

function NoNotifications() {
	return (
		<div className="no-notifications">
			<NoNotificationsIcon>No notifications!</NoNotificationsIcon>
		</div>
	);
}

export default function NotificationsArea({
	newNotes,
	readNotes,
	snoozedNotes,
	markRead,
	muteRepo,
	unmuteRepo,
	mutedRepos,
	markUnread,
	unsubscribeNote,
	openUrl,
	token,
	searchValue,
	clearSearch,
	filterType,
	appVisible,
	isMultiOpenMode,
	setMultiOpenMode,
	showListSettings,
}: {
	newNotes: Note[];
	readNotes: Note[];
	/**
	 * Unread notes that are hidden from the unread list until their snooze ends.
	 */
	snoozedNotes: Note[];
	markRead: MarkRead;
	muteRepo: MuteRepo;
	unmuteRepo: UnmuteRepo;
	mutedRepos: string[];
	markUnread: MarkUnread;
	unsubscribeNote: UnsubscribeNote;
	openUrl: OpenUrl;
	token: string;
	searchValue: string;
	clearSearch: () => void;
	filterType: FilterType;
	appVisible: boolean;
	isMultiOpenMode: boolean;
	setMultiOpenMode: (isActive: boolean) => void;
	showListSettings: () => void;
}) {
	const gitnewsUpdate = useGetGitnewsUpdate();

	type QueuedNote = { note: Note; action: QueuedAction };
	const [queuedNotes, setQueuedNotes] = React.useState<Map<string, QueuedNote>>(
		new Map()
	);

	const queueNoteAction = (note: Note, action: QueuedAction) => {
		const noteId = getNoteId(note);
		setQueuedNotes((queue) => {
			const newQueue = new Map(queue);
			const existing = newQueue.get(noteId);
			// If note is already queued with the same action, remove it (toggle off)
			if (existing && existing.action === action) {
				newQueue.delete(noteId);
			} else {
				// Otherwise, set or update the action for this note
				newQueue.set(noteId, { note, action });
			}
			return newQueue;
		});
	};

	const processQueuedNotes = React.useCallback(() => {
		if (queuedNotes.size === 0) return;

		debug('processing queued notes', queuedNotes);
		queuedNotes.forEach(({ note, action }) => {
			switch (action) {
				case 'open':
					openUrl(note.commentUrl || note.subjectUrl, { token, note });
					break;
				case 'markRead':
					markRead(token, note, 'dismiss');
					break;
				case 'markUnread':
					markUnread(note);
					break;
			}
		});
		setQueuedNotes(new Map());
	}, [queuedNotes, openUrl, markRead, markUnread, token]);
	const onKeyUp = React.useCallback((event: KeyboardEvent) => {
		debug('Notification keyUp', event.code);
		if (event.code.includes('Meta')) {
			setMultiOpenMode(false);
		}
	}, []);
	const onKeyDown = React.useCallback(
		(event: KeyboardEvent) => {
			if (event.code.includes('Meta') && !event.shiftKey) {
				setMultiOpenMode(true);
			}
		},
		[setMultiOpenMode]
	);

	React.useEffect(() => {
		if (!isMultiOpenMode && queuedNotes.size > 0) {
			processQueuedNotes();
		}
	}, [isMultiOpenMode, processQueuedNotes, queuedNotes]);

	React.useEffect(() => {
		if (!appVisible) {
			setMultiOpenMode(false);
			setConfirmingTipId(undefined);
			setSelectedNoteId(undefined);
		}
	}, [appVisible]);
	React.useEffect(() => {
		window.document.addEventListener('keyup', onKeyUp);
		return () => {
			window.document.removeEventListener('keyup', onKeyUp);
		};
	}, [onKeyUp]);
	React.useEffect(() => {
		window.document.addEventListener('keydown', onKeyDown);
		return () => {
			window.document.removeEventListener('keydown', onKeyDown);
		};
	}, [onKeyDown]);

	const [muteRequestedFor, setMuteRequested] = React.useState<Note | false>(
		false
	);
	const [unsubscribeRequestedFor, setUnsubscribeRequested] = React.useState<
		Note | false
	>(false);

	const isKeyboardShortcutsEnabled = useSelector(
		(state: AppReduxState) => state.isKeyboardShortcutsEnabled ?? false
	);
	const [selectedNoteId, setSelectedNoteId] = React.useState<
		string | undefined
	>(undefined);
	// Hidden while something else has the focus, like a button that was
	// clicked, so that only one thing looks like it will take the keys.
	const [isSelectionHidden, setSelectionHidden] = React.useState(false);
	React.useEffect(() => {
		if (!isKeyboardShortcutsEnabled) {
			return;
		}
		const onFocusIn = (event: FocusEvent) => {
			if (event.target !== document.body) {
				setSelectionHidden(true);
			}
		};
		window.document.addEventListener('focusin', onFocusIn);
		return () => {
			window.document.removeEventListener('focusin', onFocusIn);
		};
	}, [isKeyboardShortcutsEnabled]);
	// Each note's actions for keyboard shortcuts, registered by the note.
	const noteCommandsRef = React.useRef(new Map<string, NoteCommands>());
	const registerNoteCommands = React.useCallback(
		(noteId: string, commands: NoteCommands | null) => {
			if (commands) {
				noteCommandsRef.current.set(noteId, commands);
			} else {
				noteCommandsRef.current.delete(noteId);
			}
		},
		[]
	);
	const shownNoteIdsRef = React.useRef<string[]>([]);

	const hasUndoNotices = useSelector(
		(state: AppReduxState) =>
			(state.recentlyUnsubscribed ?? []).length > 0 ||
			state.recentlyMarkedRead !== undefined
	);

	const isLowPriorityEnabled = useSelector(
		(state: AppReduxState) => state.isLowPriorityEnabled
	);
	const lowPriorityTitlePatterns = useSelector(
		(state: AppReduxState) => state.lowPriorityTitlePatterns
	);
	const lowPriorityCommentPatterns = useSelector(
		(state: AppReduxState) => state.lowPriorityCommentPatterns
	);
	const lowPriorityWindowHours = useSelector(
		(state: AppReduxState) => state.lowPriorityWindowHours
	);
	const lowPriorityOptions = getLowPriorityOptions({
		isLowPriorityEnabled,
		lowPriorityTitlePatterns,
		lowPriorityCommentPatterns,
		lowPriorityWindowHours,
	});

	const isGroupByRepoEnabled = useSelector(
		(state: AppReduxState) => state.isGroupByRepoEnabled
	);
	const collapsedRepos = useSelector(
		(state: AppReduxState) => state.collapsedRepos ?? []
	);
	const isLowPriorityCollapsedSetting = useSelector(
		(state: AppReduxState) => state.isLowPriorityCollapsed ?? false
	);
	const isSnoozedCollapsedSetting = useSelector(
		(state: AppReduxState) => state.isSnoozedCollapsed ?? true
	);
	const newSinceOpenNoteIds = useSelector(
		(state: AppReduxState) => state.newSinceOpenNoteIds ?? []
	);
	const isDetectedMentionsFilterEnabled = useSelector(
		(state: AppReduxState) => state.isDetectedMentionsFilterEnabled
	);
	const hideClosed = useSelector(
		(state: AppReduxState) => state.hideClosed ?? false
	);
	const hideLowPriority = useSelector(
		(state: AppReduxState) => state.hideLowPriority ?? false
	);
	const noteFilter: NoteFilter = {
		filterType,
		includeDetectedMentions: isDetectedMentionsFilterEnabled,
		hideClosed,
		hideLowPriority,
		lowPriorityOptions,
	};

	const dispatch = useDispatch();
	const dismissedFeatureTips = useSelector(
		(state: AppReduxState) => state.dismissedFeatureTips
	);
	const lastFeatureTipDismissedAt = useSelector(
		(state: AppReduxState) => state.lastFeatureTipDismissedAt
	);
	// After a setting is turned on from its tip, keep showing the tip as a
	// confirmation until it is closed or the app is hidden.
	const [confirmingTipId, setConfirmingTipId] = React.useState<
		FeatureTipId | undefined
	>(undefined);

	const isNoteVisible = (note: Note) =>
		doesNoteMatchSearch(note, searchValue) &&
		doesNoteMatchFilter(note, noteFilter);
	const visibleUnreadNotes = newNotes.filter(isNoteVisible);
	const visibleReadNotes = readNotes.filter(isNoteVisible);
	const visibleSnoozedNotes = snoozedNotes.filter(isNoteVisible);
	// Notes that would be shown if the search were cleared.
	const hiddenBySearchCount = [
		...newNotes,
		...readNotes,
		...snoozedNotes,
	].filter(
		(note) =>
			doesNoteMatchFilter(note, noteFilter) &&
			!doesNoteMatchSearch(note, searchValue)
	).length;
	const markNotesRead = (notes: Note[]) => {
		runWithViewTransition(() =>
			notes.forEach((note) => markRead(token, note, 'dismiss'))
		);
	};

	// Suggest a setting that is off by default when the list gets into a state
	// that the setting would help with.
	const featureTip = getFeatureTip(
		visibleUnreadNotes,
		{
			isLowPriorityEnabled,
			lowPriorityTitlePatterns,
			lowPriorityCommentPatterns,
			lowPriorityWindowHours,
			isGroupByRepoEnabled,
			dismissedFeatureTips,
			lastFeatureTipDismissedAt,
		},
		{ confirmingTipId }
	);
	const setTipSettingEnabled = (tipId: FeatureTipId, isEnabled: boolean) => {
		runWithViewTransition(() =>
			dispatch(
				tipId === 'low-priority'
					? setLowPriorityEnabled(isEnabled)
					: setGroupByRepoEnabled(isEnabled)
			)
		);
	};
	const renderFeatureTip = (tipId: FeatureTipId, count?: number) => {
		if (tipId === confirmingTipId) {
			return (
				<FeatureTip
					actionLabel="Undo"
					dismissLabel="OK"
					onAction={() => {
						setTipSettingEnabled(tipId, false);
						setConfirmingTipId(undefined);
					}}
					onDismiss={() => setConfirmingTipId(undefined)}
				>
					{tipId === 'low-priority'
						? 'Moved to low priority.'
						: 'Grouped by repo.'}
				</FeatureTip>
			);
		}
		return (
			<FeatureTip
				actionLabel="Turn on"
				dismissLabel="No thanks"
				onLearnMore={showListSettings}
				onAction={() => {
					setTipSettingEnabled(tipId, true);
					dispatch(dismissFeatureTip(tipId));
					setConfirmingTipId(tipId);
				}}
				onDismiss={() => dispatch(dismissFeatureTip(tipId))}
			>
				{tipId === 'low-priority'
					? 'Updated soon after you dismissed it. Show updates like this as low priority?'
					: `${count} unread notes from this repo. Group notes by repo to mark them read together?`}
			</FeatureTip>
		);
	};
	const renderNote = (note: Note) => {
		const queuedAction = queuedNotes.get(getNoteId(note))?.action;
		return (
			<Notification
				isSelected={
					isKeyboardShortcutsEnabled &&
					!isSelectionHidden &&
					selectedNoteId === getNoteId(note)
				}
				registerCommands={registerNoteCommands}
				note={note}
				key={getNoteId(note)}
				markRead={markRead}
				markUnread={markUnread}
				unsubscribeNote={unsubscribeNote}
				token={token}
				openUrl={openUrl}
				muteRepo={muteRepo}
				unmuteRepo={unmuteRepo}
				isMuted={mutedRepos.includes(note.repositoryFullName)}
				isMuteRequested={muteRequestedFor === note}
				setMuteRequested={setMuteRequested}
				isUnsubscribeRequested={unsubscribeRequestedFor === note}
				setUnsubscribeRequested={setUnsubscribeRequested}
				isMultiOpenMode={isMultiOpenMode}
				queueNoteAction={queueNoteAction}
				queuedAction={queuedAction}
				tip={
					note === featureTip?.note
						? renderFeatureTip(featureTip.tipId, featureTip.count)
						: undefined
				}
			/>
		);
	};

	const lowPriorityNotes = visibleUnreadNotes.filter((note) =>
		isNoteLowPriority(note, lowPriorityOptions)
	);
	const countNewSinceOpen = (notes: Note[]) =>
		notes.filter((note) => newSinceOpenNoteIds.includes(getNoteId(note)))
			.length;
	// Expand every section while searching so that matches aren't hidden.
	const isLowPriorityCollapsed = !searchValue && isLowPriorityCollapsedSetting;
	const lowPriorityDivider = (
		<NotesDivider
			key="low-priority-divider"
			label="Low priority"
			isCaps
			count={lowPriorityNotes.length}
			markAllRead={() => markNotesRead(lowPriorityNotes)}
			isCollapsed={isLowPriorityCollapsed}
			toggleCollapsed={() =>
				runWithViewTransition(() =>
					dispatch(setLowPriorityCollapsed(!isLowPriorityCollapsed))
				)
			}
			newCount={
				isLowPriorityCollapsed ? countNewSinceOpen(lowPriorityNotes) : 0
			}
		/>
	);
	const lowPriorityRows = [
		lowPriorityDivider,
		...(isLowPriorityCollapsed ? [] : lowPriorityNotes.map(renderNote)),
	];
	const isSnoozedCollapsed = !searchValue && isSnoozedCollapsedSetting;
	const snoozedRows =
		visibleSnoozedNotes.length > 0
			? [
					<NotesDivider
						key="snoozed-divider"
						label="Snoozed"
						isCaps
						count={visibleSnoozedNotes.length}
						isCollapsed={isSnoozedCollapsed}
						toggleCollapsed={() =>
							runWithViewTransition(() =>
								dispatch(setSnoozedCollapsed(!isSnoozedCollapsed))
							)
						}
					/>,
					...(isSnoozedCollapsed ? [] : visibleSnoozedNotes.map(renderNote)),
				]
			: [];
	const readDivider = <NotesDivider key="read-divider" label="Read" isCaps />;

	const noteRows: React.ReactNode[] = [];
	if (isGroupByRepoEnabled) {
		// Low priority notes get their own section below the repo groups rather
		// than being mixed into them.
		const normalPriorityNotes = visibleUnreadNotes.filter(
			(note) => !lowPriorityNotes.includes(note)
		);
		groupNotesByRepo(normalPriorityNotes).forEach((group) => {
			const repo = group.repositoryFullName;
			const isCollapsed = !searchValue && collapsedRepos.includes(repo);
			noteRows.push(
				<NotesDivider
					key={`repo-divider-${repo}`}
					label={repo}
					count={group.notes.length}
					markAllRead={() => markNotesRead(group.notes)}
					isCollapsed={isCollapsed}
					toggleCollapsed={() =>
						runWithViewTransition(() =>
							dispatch(setRepoCollapsed(repo, !isCollapsed))
						)
					}
					newCount={isCollapsed ? countNewSinceOpen(group.notes) : 0}
				/>
			);
			if (!isCollapsed) {
				noteRows.push(...group.notes.map(renderNote));
			}
		});
		if (lowPriorityNotes.length > 0) {
			noteRows.push(...lowPriorityRows);
		}
		noteRows.push(...snoozedRows);
		if (
			(visibleUnreadNotes.length > 0 || snoozedRows.length > 0) &&
			visibleReadNotes.length > 0
		) {
			noteRows.push(readDivider);
		}
		noteRows.push(...visibleReadNotes.map(renderNote));
	} else {
		// Low priority notes are sorted together below the other unread notes,
		// so they get their own section between those and the read notes.
		noteRows.push(
			...visibleUnreadNotes
				.filter((note) => !lowPriorityNotes.includes(note))
				.map(renderNote)
		);
		if (lowPriorityNotes.length > 0) {
			noteRows.push(...lowPriorityRows);
		}
		noteRows.push(...snoozedRows);
		// Without a divider, read notes would look like part of the section
		// above them.
		if (
			(lowPriorityNotes.length > 0 || snoozedRows.length > 0) &&
			visibleReadNotes.length > 0
		) {
			noteRows.push(readDivider);
		}
		noteRows.push(...visibleReadNotes.map(renderNote));
	}
	// The ids of the shown notes in the order they appear, which skips notes in
	// collapsed sections. This must come from the finished rows, since some
	// sections are rendered before the rows above them.
	const shownNoteIds = noteRows
		.filter(
			(row): row is React.ReactElement<{ note: Note }> =>
				React.isValidElement(row) && row.type === Notification
		)
		.map((row) => getNoteId(row.props.note));
	shownNoteIdsRef.current = shownNoteIds;

	// If the selected note leaves the list (eg: it was snoozed or its section
	// was collapsed), select the note that took its place.
	const previousShownNoteIdsRef = React.useRef<string[]>([]);
	const shownNoteIdsKey = shownNoteIds.join('\n');
	React.useEffect(() => {
		const previousIds = previousShownNoteIdsRef.current;
		previousShownNoteIdsRef.current = shownNoteIds;
		if (!selectedNoteId || shownNoteIds.includes(selectedNoteId)) {
			return;
		}
		const previousIndex = previousIds.indexOf(selectedNoteId);
		setSelectedNoteId(
			previousIndex === -1
				? undefined
				: shownNoteIds[Math.min(previousIndex, shownNoteIds.length - 1)]
		);
	}, [shownNoteIdsKey, selectedNoteId]);

	React.useEffect(() => {
		if (!isKeyboardShortcutsEnabled || isMultiOpenMode) {
			return;
		}
		const onShortcutKeyDown = (event: KeyboardEvent) => {
			const command = getListCommand(event);
			if (!command) {
				return;
			}
			const noteIds = shownNoteIdsRef.current;
			const commands =
				selectedNoteId && !isSelectionHidden
					? noteCommandsRef.current.get(selectedNoteId)
					: undefined;
			switch (command) {
				case 'next':
				case 'previous':
					// Arrow keys would otherwise also scroll the list.
					event.preventDefault();
					// Moving the selection means the list is being used from the
					// keyboard, so stop a button clicked earlier from keeping the focus
					// (and showing a second outline) and taking Return.
					if (document.activeElement instanceof HTMLElement) {
						document.activeElement.blur();
					}
					// Coming back to the list shows the selection where it was.
					if (
						isSelectionHidden &&
						selectedNoteId &&
						noteIds.includes(selectedNoteId)
					) {
						setSelectionHidden(false);
						return;
					}
					setSelectionHidden(false);
					setSelectedNoteId(
						moveSelection(noteIds, selectedNoteId, command === 'next' ? 1 : -1)
					);
					return;
				case 'search':
					// Keep the "/" from being typed into the field.
					event.preventDefault();
					document
						.querySelector<HTMLInputElement>('.notifications__search')
						?.focus();
					return;
				case 'escape':
					if (muteRequestedFor || unsubscribeRequestedFor) {
						setMuteRequested(false);
						setUnsubscribeRequested(false);
					} else {
						setSelectedNoteId(undefined);
					}
					return;
			}
			if (!selectedNoteId || !commands) {
				return;
			}
			event.preventDefault();
			switch (command) {
				case 'open':
					commands.open();
					return;
				case 'mark-read': {
					// The note moves to the read list, so move on to the next note
					// rather than following it there.
					const nextNoteId = getSelectionAfterLeaving(noteIds, selectedNoteId);
					if (commands.markRead()) {
						setSelectedNoteId(nextNoteId);
					}
					return;
				}
				case 'mark-unread':
					commands.markUnread();
					return;
				case 'snooze':
					commands.showSnoozeMenu();
					return;
				case 'actions':
					commands.showActionsMenu();
					return;
				case 'preview':
					commands.togglePreview();
					return;
			}
		};
		window.document.addEventListener('keydown', onShortcutKeyDown);
		return () => {
			window.document.removeEventListener('keydown', onShortcutKeyDown);
		};
	}, [
		isKeyboardShortcutsEnabled,
		isMultiOpenMode,
		selectedNoteId,
		isSelectionHidden,
		muteRequestedFor,
		unsubscribeRequestedFor,
	]);

	return (
		<div className="notifications-area">
			<div className="list-notices">
				<ActiveFiltersBar />
				{searchValue && (
					<SearchActiveNotice
						searchValue={searchValue}
						hiddenCount={hiddenBySearchCount}
						clearSearch={clearSearch}
					/>
				)}
			</div>
			{newNotes.length === 0 && readNotes.length === 0 && <NoNotifications />}
			{noteRows}
			{isMultiOpenMode && <MultiOpenNotice />}
			<UndoNotices openUrl={openUrl} />
			{gitnewsUpdate.update && !hasUndoNotices && (
				<UpdateAvailableNotice
					update={gitnewsUpdate.update}
					status={gitnewsUpdate.status}
					downloadUpdate={gitnewsUpdate.downloadUpdate}
					installUpdate={gitnewsUpdate.installUpdate}
					openUrl={openUrl}
				/>
			)}
		</div>
	);
}

function doesNoteMatchSearch(note: Note, searchValue: string) {
	if (note.title.toLowerCase().includes(searchValue.toLowerCase())) {
		return true;
	}
	if (
		note.repositoryFullName.toLowerCase().includes(searchValue.toLowerCase())
	) {
		return true;
	}
	return false;
}

function isNoteInNotes(note: Note, notes: Note[]) {
	return notes.some((item) => getNoteId(item) === getNoteId(note));
}

function NotesDivider({
	label,
	count,
	isCaps,
	markAllRead,
	isCollapsed,
	toggleCollapsed,
	newCount,
}: {
	label: string;
	count?: number;
	isCaps?: boolean;
	markAllRead?: () => void;
	isCollapsed?: boolean;
	toggleCollapsed?: () => void;
	/**
	 * Notes in a collapsed group that were unseen when the app was opened.
	 */
	newCount?: number;
}) {
	const [isConfirming, setIsConfirming] = React.useState(false);
	const labelClassName = isCaps
		? 'notes-divider__label notes-divider__label--caps'
		: 'notes-divider__label';
	const labelText = (
		<>
			{label}
			{count !== undefined && ` (${count})`}
		</>
	);
	return (
		<div className="notes-divider">
			{toggleCollapsed ? (
				<button
					className="notes-divider__toggle"
					onClick={toggleCollapsed}
					aria-expanded={!isCollapsed}
					title={isCollapsed ? 'Show notes' : 'Hide notes'}
				>
					<Gridicon
						icon={isCollapsed ? 'chevron-right' : 'chevron-down'}
						size={12}
						className="notes-divider__chevron"
					/>
					<span className={labelClassName}>{labelText}</span>
					{newCount ? (
						<span className="notes-divider__new-count">{newCount} new</span>
					) : null}
				</button>
			) : (
				<span className={labelClassName}>{labelText}</span>
			)}
			{markAllRead &&
				(isConfirming ? (
					<span className="notes-divider__actions">
						<span>Mark {count} read?</span>
						<button
							className="notes-divider__button"
							onClick={() => {
								setIsConfirming(false);
								markAllRead();
							}}
						>
							Yes
						</button>
						<button
							className="notes-divider__button"
							onClick={() => setIsConfirming(false)}
						>
							Cancel
						</button>
					</span>
				) : (
					<button
						className="notes-divider__button"
						onClick={() => setIsConfirming(true)}
					>
						Mark all read
					</button>
				))}
		</div>
	);
}

function SearchActiveNotice({
	searchValue,
	hiddenCount,
	clearSearch,
}: {
	searchValue: string;
	hiddenCount: number;
	clearSearch: () => void;
}) {
	return (
		<div className="search-active-notice">
			<span className="search-active-notice__label">
				{hiddenCount === 1
					? '1 notification hidden'
					: `${hiddenCount} notifications hidden`}{' '}
				by search &ldquo;{searchValue}&rdquo;
			</span>
			<button className="search-active-notice__clear" onClick={clearSearch}>
				Clear search
			</button>
		</div>
	);
}

function MultiOpenNotice() {
	return (
		<div className="multi-open-notice">
			<span>
				Click multiple notifications to open or mark as read, then release the
				Command key
			</span>
		</div>
	);
}

function UpdateAvailableNotice({
	update,
	status,
	downloadUpdate,
	installUpdate,
	openUrl,
}: {
	update: AppUpdate;
	status: UpdateStatus;
	downloadUpdate: () => void;
	installUpdate: () => void;
	openUrl: OpenUrl;
}) {
	const { version, releaseUrl } = update;
	const { message, actionLabel, action } = {
		available: {
			message: `Gitnews ${version} is available`,
			actionLabel: 'Update',
			action: downloadUpdate,
		},
		downloading: {
			message: `Downloading Gitnews ${version}…`,
			actionLabel: null,
			action: null,
		},
		ready: {
			message: `Gitnews ${version} is ready`,
			actionLabel: 'Restart',
			action: installUpdate,
		},
		failed: {
			message: `Couldn't install Gitnews ${version}`,
			actionLabel: 'Download',
			action: () => openUrl(releaseUrl),
		},
	}[status];
	return (
		<div className="update-available-notice" role="status">
			<div className="update-available-notice__body">
				<span className="update-available-notice__message" title={message}>
					{message}
				</span>
				{action && (
					<button className="update-available-notice__action" onClick={action}>
						{actionLabel}
					</button>
				)}
			</div>
		</div>
	);
}
