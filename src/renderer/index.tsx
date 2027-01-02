import React from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';

import App from './components/app';
import AppWrapper, { AppError } from './components/app-wrapper';
import { initToken, setIsDemoMode, initAccounts } from './lib/reducer';
import { store, persistor } from './lib/store';

import './styles.css';

function quitApp(): void {
	// Saving state is throttled so make sure pending changes are written.
	persistor.flush().finally(() => window.electronApi.quitApp());
}

async function getVersion(): Promise<string> {
	return window.electronApi.getVersion();
}

async function initializeStore() {
	const isDemoMode = await window.electronApi.isDemoMode();
	const token = await window.electronApi.getToken();
	const accounts = await window.electronApi.getAccounts();
	window.electronApi.logMessage(
		'Initializing accounts in app to data from store',
		'info'
	);
	store.dispatch(setIsDemoMode(isDemoMode));
	store.dispatch(initToken(token));
	store.dispatch(initAccounts(accounts));
}

async function runApp() {
	window.electronApi.logMessage('Initializing renderer', 'info');
	const main = window.document.querySelector('#app');
	if (!main) {
		console.error('Could not find main element'); //eslint-disable-line no-console
		return;
	}

	const quitButton = main.querySelector<HTMLButtonElement>('#quit-loading');
	if (quitButton) {
		quitButton.addEventListener('click', quitApp);
		quitButton.hidden = false;
	}

	const root = createRoot(main);
	try {
		await initializeStore();
	} catch (error) {
		console.error(error);
		window.electronApi.logMessage('Failed to initialize renderer', 'error');
		root.render(<AppError quitApp={quitApp} />);
		return;
	}

	root.render(
		<Provider store={store}>
			<AppWrapper quitApp={quitApp}>
				<App getVersion={getVersion} quitApp={quitApp} />
			</AppWrapper>
		</Provider>
	);
}

runApp();
