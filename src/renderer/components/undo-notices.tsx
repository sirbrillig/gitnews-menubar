import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import Gridicon from 'gridicons';
import {
	dismissMarkedReadNotice,
	dismissUnsubscribedNotice,
	undoMarkNotesRead,
	undoUnsubscribeNote,
} from '../lib/reducer';
import { getNoteId } from '../lib/helpers';
import { MARKED_READ_NOTICE_DURATION_MS } from '../lib/constants';
import { AppReduxState, OpenUrl } from '../types';

// Long enough to notice and react, since after this there is no way to find
// the thread again from the app.
export const UNSUBSCRIBED_NOTICE_DURATION_MS = 30 * 1000;
const TICK_MS = 1000;

/**
 * Notices at the bottom of the list that let the user undo recent actions.
 */
export default function UndoNotices({ openUrl }: { openUrl: OpenUrl }) {
	const recentlyUnsubscribed = useSelector(
		(state: AppReduxState) => state.recentlyUnsubscribed ?? []
	);
	const recentlyMarkedRead = useSelector(
		(state: AppReduxState) => state.recentlyMarkedRead
	);
	const dispatch = useDispatch();
	const now = useNow(
		recentlyUnsubscribed.length > 0 || recentlyMarkedRead !== undefined
	);

	const getUnsubscribedRemainingMs = (unsubscribedAt: number) =>
		unsubscribedAt + UNSUBSCRIBED_NOTICE_DURATION_MS - now;
	const markedReadRemainingMs = recentlyMarkedRead
		? recentlyMarkedRead.markedReadAt + MARKED_READ_NOTICE_DURATION_MS - now
		: 0;

	React.useEffect(() => {
		recentlyUnsubscribed
			.filter((item) => getUnsubscribedRemainingMs(item.unsubscribedAt) <= 0)
			.forEach((item) =>
				dispatch(dismissUnsubscribedNotice(getNoteId(item.note)))
			);
		if (recentlyMarkedRead && markedReadRemainingMs <= 0) {
			dispatch(dismissMarkedReadNotice());
		}
	}, [now, recentlyUnsubscribed, recentlyMarkedRead]);

	const activeUnsubscribed = recentlyUnsubscribed.filter(
		(item) => getUnsubscribedRemainingMs(item.unsubscribedAt) > 0
	);
	const isMarkedReadActive = markedReadRemainingMs > 0;
	if (activeUnsubscribed.length === 0 && !isMarkedReadActive) {
		return null;
	}
	return (
		<div className="undo-notices">
			{activeUnsubscribed.map((item) => {
				const { note } = item;
				const url = note.commentUrl || note.subjectUrl;
				return (
					<UndoNotice
						key={getNoteId(note)}
						remainingMs={getUnsubscribedRemainingMs(item.unsubscribedAt)}
						durationMs={UNSUBSCRIBED_NOTICE_DURATION_MS}
						dismiss={() => dispatch(dismissUnsubscribedNotice(getNoteId(note)))}
						undo={() => dispatch(undoUnsubscribeNote(note))}
					>
						<span className="undo-notice__prefix">Unsubscribed from</span>
						<button
							className="undo-notice__link"
							onClick={() => openUrl(url)}
							title={`${note.repositoryFullName}: ${note.title}`}
						>
							{note.title}
						</button>
					</UndoNotice>
				);
			})}
			{recentlyMarkedRead && isMarkedReadActive && (
				<UndoNotice
					// A new key restarts the timer bar when more notes are added.
					key={`marked-read-${recentlyMarkedRead.markedReadAt}`}
					remainingMs={markedReadRemainingMs}
					durationMs={MARKED_READ_NOTICE_DURATION_MS}
					dismiss={() => dispatch(dismissMarkedReadNotice())}
					undo={() => dispatch(undoMarkNotesRead())}
				>
					<MarkedReadMessage notes={recentlyMarkedRead.notes} />
				</UndoNotice>
			)}
		</div>
	);
}

/**
 * The current time, updated every tick while `isActive`.
 *
 * The window may be hidden and shown again while a notice is active; the timer
 * is based on wall-clock time so it keeps counting down regardless.
 */
function useNow(isActive: boolean): number {
	const [now, setNow] = React.useState(Date.now());
	React.useEffect(() => {
		if (!isActive) {
			return;
		}
		setNow(Date.now());
		const interval = setInterval(() => setNow(Date.now()), TICK_MS);
		return () => clearInterval(interval);
	}, [isActive]);
	return now;
}

function MarkedReadMessage({
	notes,
}: {
	notes: NonNullable<AppReduxState['recentlyMarkedRead']>['notes'];
}) {
	if (notes.length === 1) {
		const [note] = notes;
		return (
			<>
				<span className="undo-notice__prefix">Marked read</span>
				<span
					className="undo-notice__title"
					title={`${note.repositoryFullName}: ${note.title}`}
				>
					{note.title}
				</span>
			</>
		);
	}
	return (
		<span className="undo-notice__prefix">
			Marked {notes.length} notes read
		</span>
	);
}

function UndoNotice({
	remainingMs,
	durationMs,
	dismiss,
	undo,
	children,
}: {
	remainingMs: number;
	durationMs: number;
	dismiss: () => void;
	undo: () => void;
	children: React.ReactNode;
}) {
	// After the first paint, render the bar at where it will be on the next tick
	// and let a linear transition of the same length animate it there, so it
	// moves smoothly.
	const [hasPainted, setHasPainted] = React.useState(false);
	React.useEffect(() => {
		const frame = requestAnimationFrame(() => setHasPainted(true));
		return () => cancelAnimationFrame(frame);
	}, []);
	const nextRemainingMs = hasPainted
		? Math.max(0, remainingMs - TICK_MS)
		: remainingMs;
	const percentRemaining = Math.min(100, (nextRemainingMs / durationMs) * 100);
	return (
		<div className="undo-notice" role="status">
			<div className="undo-notice__body">
				<span className="undo-notice__message">{children}</span>
				<button className="undo-notice__undo" onClick={undo}>
					Undo
				</button>
				<button
					className="undo-notice__dismiss"
					onClick={dismiss}
					aria-label="Dismiss"
					title="Dismiss"
				>
					<Gridicon icon="cross-small" size={18} />
				</button>
			</div>
			<div className="undo-notice__timer">
				<div
					className="undo-notice__timer-bar"
					style={{
						width: `${percentRemaining}%`,
						transitionDuration: `${TICK_MS}ms`,
					}}
				/>
			</div>
		</div>
	);
}
