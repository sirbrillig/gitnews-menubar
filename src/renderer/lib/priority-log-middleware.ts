import { Middleware } from 'redux';
import type { AppReduxState, Note } from '../types';
import {
	getLowPriorityOptions,
	getLowPriorityReason,
	getNoteId,
	isAction,
	LowPriorityReason,
} from './helpers';

type PriorityState = Pick<
	AppReduxState,
	| 'notes'
	| 'isLowPriorityEnabled'
	| 'lowPriorityTitlePatterns'
	| 'lowPriorityCommentPatterns'
	| 'lowPriorityWindowHours'
>;

export interface LowPriorityChange {
	note: Note;
	from: LowPriorityReason | undefined;
	to: LowPriorityReason | undefined;
}

function getLowPriorityReasons(
	state: PriorityState
): Map<string, LowPriorityReason | undefined> {
	const options = getLowPriorityOptions(state);
	return new Map(
		state.notes.map((note) => [
			getNoteId(note),
			getLowPriorityReason(note, options),
		])
	);
}

/**
 * Return the notes whose low priority reason differs between the two states,
 * including notes that are new in the next state and low priority.
 */
export function getLowPriorityChanges(
	prevState: PriorityState,
	nextState: PriorityState
): LowPriorityChange[] {
	const prevReasons = getLowPriorityReasons(prevState);
	const nextReasons = getLowPriorityReasons(nextState);
	return nextState.notes.flatMap((note) => {
		const noteId = getNoteId(note);
		const from = prevReasons.get(noteId);
		const to = nextReasons.get(noteId);
		return from === to ? [] : [{ note, from, to }];
	});
}

function hasPriorityInputChanged(
	prevState: PriorityState,
	nextState: PriorityState
): boolean {
	return (
		prevState.notes !== nextState.notes ||
		prevState.isLowPriorityEnabled !== nextState.isLowPriorityEnabled ||
		prevState.lowPriorityTitlePatterns !== nextState.lowPriorityTitlePatterns ||
		prevState.lowPriorityCommentPatterns !==
			nextState.lowPriorityCommentPatterns ||
		prevState.lowPriorityWindowHours !== nextState.lowPriorityWindowHours
	);
}

function describeNote(note: Note): string {
	return `note ${note.id} "${note.title}" (${note.repositoryFullName}, updatedAt: ${note.updatedAt}, reason: ${note.api?.notification?.reason ?? 'unknown'})`;
}

function formatTime(ms: number | undefined): string {
	return ms ? new Date(ms).toISOString() : 'never';
}

export function formatLowPriorityChange({
	note,
	from,
	to,
}: LowPriorityChange): string {
	const details = [
		`dismissedAt: ${formatTime(note.gitnewsDismissedAt)}`,
		`latest comment: ${note.commentUrl || 'none'}`,
		`latestCommentMentionsYou: ${note.latestCommentMentionsYou === true}`,
	];
	if (note.mentionFoundSince) {
		details.push(`mention found since ${formatTime(note.mentionFoundSince)}`);
	}
	if (note.replyFoundSince) {
		details.push(`reply found since ${formatTime(note.replyFoundSince)}`);
	}
	if (note.gitnewsPriorityOverride) {
		details.push(`override: ${note.gitnewsPriorityOverride.priority}`);
	}
	if (!to) {
		return `Low priority removed (was ${from}) for ${describeNote(note)}; ${details.join(', ')}`;
	}
	const change = from ? `changed from ${from} to ${to}` : `set (${to})`;
	return `Low priority ${change} for ${describeNote(note)}; ${details.join(', ')}`;
}

function getUserActionMessage(action: unknown): string | undefined {
	if (!isAction(action)) {
		return undefined;
	}
	switch (action.type) {
		case 'MARK_NOTE_READ':
			return `Marked read (${action.source ?? 'unknown source'}): ${describeNote(action.note)}`;
		case 'MARK_NOTE_UNREAD':
			return `Marked unread: ${describeNote(action.note)}`;
		case 'SET_NOTE_PRIORITY':
			return `Set priority to ${action.priority ?? 'automatic'}: ${describeNote(action.note)}`;
		case 'REMOVE_NOTE_LOW_PRIORITY':
			return `Removed low priority: ${describeNote(action.note)}`;
	}
	return undefined;
}

/**
 * Log the actions that affect a note's priority and every change to a note's
 * low priority reason, so that it is possible to find out later why a note was
 * or was not shown as low priority.
 */
export const priorityLogMiddleware: Middleware<unknown, AppReduxState> =
	(store) => (next) => (action) => {
		const userActionMessage = getUserActionMessage(action);
		if (userActionMessage) {
			window.electronApi.logMessage(userActionMessage, 'info');
		}
		const prevState = store.getState();
		if (isAction(action) && action.type === 'UNDO_MARK_NOTES_READ') {
			(prevState.recentlyMarkedRead?.notes ?? []).forEach((note) =>
				window.electronApi.logMessage(
					`Undid mark read: ${describeNote(note)}`,
					'info'
				)
			);
		}
		const result = next(action);
		const nextState = store.getState();
		if (hasPriorityInputChanged(prevState, nextState)) {
			for (const change of getLowPriorityChanges(prevState, nextState)) {
				window.electronApi.logMessage(formatLowPriorityChange(change), 'info');
			}
		}
		return result;
	};
