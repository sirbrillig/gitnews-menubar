import React from 'react';
import Gridicon from 'gridicons';
import { useDispatch, useSelector } from 'react-redux';
import { AppReduxState, ChangeAutoload } from '../types';
import { setKeyboardShortcutsEnabled } from '../lib/reducer';
import { LIST_SHORTCUTS } from '../lib/list-shortcuts';
import {
	formatShortcut,
	getShortcutFromKeyEvent,
	ShortcutResult,
} from '../lib/keyboard-shortcut';

export default function ConfigPage({
	showAccounts,
	showListSettings,
	showAbout,
	quitApp,
	isAutoLoadEnabled,
	changeAutoLoad,
	isLogging,
	toggleLogging,
}: {
	showAccounts: () => void;
	showListSettings: () => void;
	showAbout: () => void;
	quitApp: () => void;
	isAutoLoadEnabled: boolean;
	changeAutoLoad: ChangeAutoload;
	isLogging: boolean;
	toggleLogging: (newSetting: boolean) => void;
}) {
	const toggleAutoLoad = (event: { target: { checked: boolean } }) =>
		changeAutoLoad(event.target.checked);
	const toggleIsLogging = (event: { target: { checked: boolean } }) =>
		toggleLogging(event.target.checked);
	const [isUpdateCheckEnabled, toggleUpdateCheck] = useUpdateCheckSetting();
	const [isBetaUpdatesEnabled, toggleBetaUpdates] = useBetaUpdatesSetting();

	return (
		<div className="config-page">
			<div className="config-section">
				<div className="config-section__label">Settings</div>
				<ul className="config-page__settings">
					<li className="config-row config-row--nav">
						<button className="edit-token-button" onClick={showAccounts}>
							Accounts
						</button>
					</li>
					<li className="config-row config-row--nav">
						<button className="list-settings-button" onClick={showListSettings}>
							Notification list
						</button>
					</li>
					<li className="config-row config-row--toggle">
						<label htmlFor="auto-load-setting">Launch at login</label>
						<input
							type="checkbox"
							id="auto-load-setting"
							checked={isAutoLoadEnabled}
							onChange={toggleAutoLoad}
						/>
					</li>
					<OpenShortcutSetting />
					<ListShortcutsSetting />
					<li className="config-row config-row--toggle">
						<div>
							<label htmlFor="logging-setting">Enable error logging</label>
							<p className="config-row__hint">
								Logs are written to ~/Library/Logs/Gitnews/main.log
							</p>
						</div>
						<input
							type="checkbox"
							id="logging-setting"
							checked={isLogging}
							onChange={toggleIsLogging}
						/>
					</li>
					<li className="config-row config-row--toggle">
						<div>
							<label htmlFor="update-check-setting">Check for updates</label>
							<p className="config-row__hint">
								Show a notice when a new version of Gitnews is available
							</p>
						</div>
						<input
							type="checkbox"
							id="update-check-setting"
							checked={isUpdateCheckEnabled}
							onChange={(event) => toggleUpdateCheck(event.target.checked)}
						/>
					</li>
					<li className="config-row config-row--toggle">
						<div>
							<label htmlFor="beta-updates-setting">Include beta updates</label>
							<p className="config-row__hint">
								Offer prerelease versions when checking for updates
							</p>
						</div>
						<input
							type="checkbox"
							id="beta-updates-setting"
							checked={isBetaUpdatesEnabled}
							disabled={!isUpdateCheckEnabled}
							onChange={(event) => toggleBetaUpdates(event.target.checked)}
						/>
					</li>
					<li className="config-row config-row--nav">
						<button className="about-button" onClick={showAbout}>
							About
						</button>
					</li>
				</ul>
			</div>
			<div className="config-page__buttons">
				<button className="btn--cancel quit-button" onClick={quitApp}>
					Quit
				</button>
			</div>
		</div>
	);
}

function ListShortcutsSetting() {
	const dispatch = useDispatch();
	const isEnabled = useSelector(
		(state: AppReduxState) => state.isKeyboardShortcutsEnabled ?? false
	);
	return (
		<li className="config-row config-row--toggle config-row--wrap">
			<div>
				<label htmlFor="list-shortcuts-setting">
					Use keyboard shortcuts in the list
				</label>
				<p className="config-row__hint">
					Move through notes and act on them without the mouse
				</p>
			</div>
			<input
				type="checkbox"
				id="list-shortcuts-setting"
				checked={isEnabled}
				onChange={(event) =>
					dispatch(setKeyboardShortcutsEnabled(event.target.checked))
				}
			/>
			{isEnabled && (
				<dl className="list-shortcuts">
					{LIST_SHORTCUTS.map(({ keys, description }) => (
						<React.Fragment key={description}>
							<dt>
								{keys.map((key) => (
									<kbd key={key}>{key}</kbd>
								))}
							</dt>
							<dd>{description}</dd>
						</React.Fragment>
					))}
				</dl>
			)}
		</li>
	);
}

function getShortcutErrorMessage(
	error: Extract<ShortcutResult, { error: string }>['error'] | 'in-use'
): string {
	switch (error) {
		case 'needs-modifier':
			return 'Include ⌘, ⌃, or ⌥ so the shortcut doesn’t get in the way of typing';
		case 'unsupported-key':
			return 'That key can’t be used in a shortcut';
		case 'in-use':
			return 'That shortcut is already used by macOS or another app';
		case 'modifier-only':
			return '';
	}
}

function OpenShortcutSetting() {
	const [shortcut, setShortcut] = React.useState('');
	const [isRecording, setIsRecording] = React.useState(false);
	const [errorMessage, setErrorMessage] = React.useState('');
	React.useEffect(() => {
		window.electronApi.getOpenShortcut().then(setShortcut);
	}, []);

	React.useEffect(() => {
		if (!isRecording) {
			return;
		}
		window.electronApi.pauseOpenShortcut(true);
		const stopRecording = () => setIsRecording(false);
		const onKeyDown = (event: KeyboardEvent) => {
			event.preventDefault();
			event.stopPropagation();
			const hasModifier = event.metaKey || event.ctrlKey || event.altKey;
			if (event.code === 'Escape' && !hasModifier) {
				setErrorMessage('');
				stopRecording();
				return;
			}
			const result = getShortcutFromKeyEvent(event);
			if ('error' in result) {
				setErrorMessage(getShortcutErrorMessage(result.error));
				return;
			}
			stopRecording();
			window.electronApi
				.setOpenShortcut(result.accelerator)
				.then((isRegistered) => {
					if (isRegistered) {
						setShortcut(result.accelerator);
						setErrorMessage('');
					} else {
						setErrorMessage(getShortcutErrorMessage('in-use'));
					}
				});
		};
		window.addEventListener('keydown', onKeyDown, true);
		window.addEventListener('blur', stopRecording);
		return () => {
			window.removeEventListener('keydown', onKeyDown, true);
			window.removeEventListener('blur', stopRecording);
			window.electronApi.pauseOpenShortcut(false);
		};
	}, [isRecording]);

	const clearShortcut = () => {
		setErrorMessage('');
		window.electronApi.setOpenShortcut('').then(() => setShortcut(''));
	};

	let buttonLabel = 'Record shortcut';
	if (isRecording) {
		buttonLabel = 'Recording…';
	} else if (shortcut) {
		buttonLabel = formatShortcut(shortcut);
	}
	return (
		<li className="config-row config-row--toggle">
			<div>
				<label htmlFor="open-shortcut-setting">Keyboard shortcut</label>
				{/* Swapped rather than added to so the row doesn't change height. */}
				<p className="config-row__hint">
					{isRecording
						? 'Press a shortcut, or Esc to cancel.'
						: 'Show or hide Gitnews from any app.'}
				</p>
				{errorMessage && (
					<p className="config-row__error" role="alert">
						{errorMessage}
					</p>
				)}
			</div>
			<div className="open-shortcut-setting">
				<button
					id="open-shortcut-setting"
					className={
						isRecording
							? 'btn--cancel open-shortcut-setting__record open-shortcut-setting__record--recording'
							: 'btn--cancel open-shortcut-setting__record'
					}
					onClick={() => {
						setErrorMessage('');
						setIsRecording(!isRecording);
					}}
				>
					{buttonLabel}
				</button>
				{/* Hidden rather than removed so the button doesn't move. */}
				<button
					className="open-shortcut-setting__clear"
					onClick={clearShortcut}
					aria-label="Remove shortcut"
					title="Remove shortcut"
					hidden={!shortcut || isRecording}
				>
					<Gridicon icon="cross-small" size={18} />
				</button>
			</div>
		</li>
	);
}

function useUpdateCheckSetting(): [boolean, (isEnabled: boolean) => void] {
	const [isEnabled, setIsEnabled] = React.useState(true);
	React.useEffect(() => {
		window.electronApi.isUpdateCheckEnabled().then(setIsEnabled);
	}, []);
	const toggle = React.useCallback((newValue: boolean) => {
		setIsEnabled(newValue);
		window.electronApi.setUpdateCheckEnabled(newValue);
	}, []);
	return [isEnabled, toggle];
}

function useBetaUpdatesSetting(): [boolean, (isEnabled: boolean) => void] {
	const [isEnabled, setIsEnabled] = React.useState(false);
	React.useEffect(() => {
		window.electronApi.isBetaUpdatesEnabled().then(setIsEnabled);
	}, []);
	const toggle = React.useCallback((newValue: boolean) => {
		setIsEnabled(newValue);
		window.electronApi.setBetaUpdatesEnabled(newValue);
	}, []);
	return [isEnabled, toggle];
}
