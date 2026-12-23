import type { AccountInfo } from '../../shared-types';

export const PANE_NOTIFICATIONS = 'notifications-pane';
export const PANE_ACCOUNTS = 'accounts-pane';
export const PANE_ACCOUNT_EDIT = 'account-edit-pane';
export const PANE_CONFIG = 'config-pane';
export const PANE_MUTED_REPOS = 'muted-repos-pane';
export const PANE_LOW_PRIORITY_TITLES = 'low-priority-titles-pane';
export const PANE_LIST_SETTINGS = 'list-settings-pane';
export const PANE_ABOUT = 'about-pane';

/**
 * How long the undo notice stays after marking notes read. Shorter than for
 * unsubscribing, since marked read notes stay in the read list.
 */
export const MARKED_READ_NOTICE_DURATION_MS = 10 * 1000;

export const defaultAccountInfo: AccountInfo = {
	id: 'main-github-api',
	name: 'GitHub',
	serverUrl: 'https://api.github.com',
	apiKey: '',
};
