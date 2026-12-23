import { contextBridge, ipcRenderer } from 'electron';
import {
	AccountInfo,
	BasicNote,
	ContextMenuItem,
	ContextMenuPosition,
	IconType,
	MainBridge,
	Note,
} from './renderer/types';

const bridge: MainBridge = {
	quitApp: () => ipcRenderer.send('quit-app'),
	toggleLogging: (isLogging: boolean) =>
		ipcRenderer.send('toggle-logging', isLogging),
	logMessage: (message: string, level: 'info' | 'warn' | 'error') =>
		ipcRenderer.send('log-message', message, level),
	toggleAutoLaunch: (isEnabled: boolean) =>
		ipcRenderer.send('toggle-auto-launch', isEnabled),
	openUrl: (url: string) => ipcRenderer.invoke('open-url', url),
	setIcon: (nextIcon: IconType) => ipcRenderer.send('set-icon', nextIcon),
	onHide: (callback: () => void) => ipcRenderer.on('hide-app', callback),
	onShow: (callback: () => void) => ipcRenderer.on('show-app', callback),
	onClick: (callback: () => void) => ipcRenderer.on('menubar-click', callback),
	getToken: () => ipcRenderer.invoke('token:get'),
	getVersion: () => ipcRenderer.invoke('version:get'),
	isDemoMode: () => ipcRenderer.invoke('is-demo-mode:get'),
	isAutoLaunchEnabled: () => ipcRenderer.invoke('is-auto-launch:get'),
	listBasicNotificationsForAccount: (account: AccountInfo) =>
		ipcRenderer.invoke('basic-notifications-for-account:list', account),
	enrichNotificationsForAccount: (
		account: AccountInfo,
		basicNotes: BasicNote[]
	) =>
		ipcRenderer.invoke('notifications-for-account:enrich', account, basicNotes),
	getMissingTokenScopes: (account: AccountInfo) =>
		ipcRenderer.invoke('token-scopes-for-account:missing', account),
	markNotificationRead: (note: Note, account: AccountInfo) =>
		ipcRenderer.invoke('mark-note-as-read', note, account),
	unsubscribeNotification: (note: Note, account: AccountInfo) =>
		ipcRenderer.invoke('unsubscribe-notification', note, account),
	resubscribeNotification: (note: Note, account: AccountInfo) =>
		ipcRenderer.invoke('resubscribe-notification', note, account),
	saveAccounts: (accounts: AccountInfo[]) =>
		ipcRenderer.send('accounts:set', accounts),
	getAccounts: () => ipcRenderer.invoke('accounts:get'),
	getAppStateItem: (key: string) => ipcRenderer.invoke('app-state:get', key),
	setAppStateItem: (key: string, value: string) =>
		ipcRenderer.invoke('app-state:set', key, value),
	removeAppStateItem: (key: string) =>
		ipcRenderer.invoke('app-state:remove', key),
	showContextMenu: (items: ContextMenuItem[], position?: ContextMenuPosition) =>
		ipcRenderer.invoke('context-menu:show', items, position),
	exportLowPriorityPatterns: (contents: string) =>
		ipcRenderer.invoke('low-priority-patterns:export', contents),
	importLowPriorityPatterns: () =>
		ipcRenderer.invoke('low-priority-patterns:import'),
	checkForAppUpdate: () => ipcRenderer.invoke('app-update:check'),
	downloadAppUpdate: () => ipcRenderer.invoke('app-update:download'),
	installAppUpdate: () => ipcRenderer.send('app-update:install'),
	isUpdateCheckEnabled: () => ipcRenderer.invoke('update-check:get'),
	setUpdateCheckEnabled: (isEnabled: boolean) =>
		ipcRenderer.invoke('update-check:set', isEnabled),
	isBetaUpdatesEnabled: () => ipcRenderer.invoke('beta-updates:get'),
	setBetaUpdatesEnabled: (isEnabled: boolean) =>
		ipcRenderer.invoke('beta-updates:set', isEnabled),
	isPublicAvatarMatchEnabled: () =>
		ipcRenderer.invoke('public-avatar-match:get'),
	setPublicAvatarMatchEnabled: (isEnabled: boolean) =>
		ipcRenderer.invoke('public-avatar-match:set', isEnabled),
	getOpenShortcut: () => ipcRenderer.invoke('open-shortcut:get'),
	setOpenShortcut: (accelerator: string) =>
		ipcRenderer.invoke('open-shortcut:set', accelerator),
	pauseOpenShortcut: (isPaused: boolean) =>
		ipcRenderer.invoke('open-shortcut:pause', isPaused),
};

contextBridge.exposeInMainWorld('electronApi', bridge);
