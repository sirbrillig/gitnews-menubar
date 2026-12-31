/* globals describe, it, expect, jest, beforeEach, afterEach */
const { readFileSync } = require('fs');
const html = readFileSync(
	require.resolve('../src/renderer/index.html'),
	'utf8'
);

jest.mock('../src/renderer/styles.css', () => ({}));
jest.mock('../src/renderer/components/app', () =>
	jest.fn(() => 'Notifications')
);
jest.mock('../src/renderer/lib/store', () => ({
	store: require('redux').createStore(() => ({})),
	persistor: { flush: jest.fn() },
}));

describe('renderer startup', () => {
	let act, root;
	beforeEach(() => {
		jest.resetModules();
		act = require('react').act;
		global.IS_REACT_ACT_ENVIRONMENT = true;
		const client = require('react-dom/client');
		const createRoot = client.createRoot;
		jest.spyOn(client, 'createRoot').mockImplementation((node) => {
			root = createRoot(node);
			return root;
		});
		const page = new DOMParser().parseFromString(html, 'text/html');
		document.head.innerHTML = page.head.innerHTML;
		document.body.innerHTML = page.body.innerHTML;
		window.electronApi = {
			logMessage: jest.fn(),
			quitApp: jest.fn(),
			isDemoMode: async () => false,
			getToken: async () => '',
			getAccounts: async () => [],
			onHide: jest.fn(),
			onShow: jest.fn(),
			onClick: jest.fn(),
		};
	});

	afterEach(() => {
		if (root) {
			act(() => root.unmount());
			root = undefined;
		}
		jest.restoreAllMocks();
		delete global.IS_REACT_ACT_ENVIRONMENT;
		delete window.electronApi;
		document.head.innerHTML = '';
		document.body.innerHTML = '';
	});

	async function start() {
		await act(async () => {
			require('../src/renderer/index');
		});
	}

	async function expectRecovery() {
		expect(document.body.textContent).toMatch(/Command-Q.*quit.*reopen/i);
		const { persistor } = require('../src/renderer/lib/store');
		const flush = Promise.withResolvers();
		persistor.flush.mockReturnValue(flush.promise);
		const button = document.querySelector('button');
		expect(button.textContent.trim()).toBe('Quit Gitnews');
		expect(button.hidden).toBe(false);
		button.click();
		expect(persistor.flush).toHaveBeenCalledTimes(1);
		await Promise.resolve();
		expect(window.electronApi.quitApp).not.toHaveBeenCalled();
		flush.resolve();
		await flush.promise;
		expect(window.electronApi.quitApp).toHaveBeenCalledTimes(1);
	}

	async function expectFailure() {
		expect(document.querySelector('[role="alert"]')).not.toBeNull();
		expect(document.body.textContent).not.toContain('private details');
		expect(window.electronApi.logMessage).toHaveBeenCalledWith(
			expect.any(String),
			'error'
		);
		await expectRecovery();
	}

	it('keeps the instructions in the HTML and hides help on a normal launch', async () => {
		expect(document.body.textContent).toMatch(/Command-Q.*quit.*reopen/i);
		const help = document.querySelector('.app-loading-help');
		expect(getComputedStyle(help).visibility).toBe('hidden');
		expect(help.querySelector('button').hidden).toBe(true);
		await start();
		expect(document.body.textContent.trim()).toBe('Notifications');
		expect(window.electronApi.quitApp).not.toHaveBeenCalled();
		expect(window.electronApi.logMessage).toHaveBeenCalledWith(
			'Initializing renderer',
			'info'
		);
		expect(window.electronApi.logMessage).not.toHaveBeenCalledWith(
			expect.any(String),
			'error'
		);
	});

	it('offers help during a slow startup and replaces it when loading finishes', async () => {
		const accounts = Promise.withResolvers();
		window.electronApi.getAccounts = () => accounts.promise;
		await start();
		expect(document.querySelector('[role="alert"]')).toBeNull();
		expect(document.body.textContent).toMatch(/Loading/);
		await expectRecovery();
		await act(async () => accounts.resolve([]));
		expect(document.body.textContent.trim()).toBe('Notifications');
	});

	it('shows recovery instructions if initialization fails', async () => {
		const error = new Error('private details');
		window.electronApi.getAccounts = jest.fn().mockRejectedValue(error);
		const report = jest.spyOn(console, 'error').mockImplementation(() => {});
		await start();
		await expectFailure();
		expect(report).toHaveBeenCalledWith(error);
	});

	it('shows recovery instructions if rendering fails after startup', async () => {
		const React = require('react');
		const App = require('../src/renderer/components/app');
		App.mockImplementation(function TestApp() {
			const [open, setOpen] = React.useState(false);
			if (open) {
				throw new Error('private details');
			}
			return <button onClick={() => setOpen(true)}>Open</button>;
		});
		await start();
		// React reports caught render errors to the console in development.
		jest.spyOn(console, 'error').mockImplementation(() => {});
		act(() => document.querySelector('button').click());
		await expectFailure();
	});
});
