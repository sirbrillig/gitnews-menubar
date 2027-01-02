import React from 'react';
import { connect } from 'react-redux';
import {
	markAllNotesSeen,
	scrollToTop,
	markAppHidden,
	markAppShown,
} from '../lib/reducer';

interface AppWrapperProps {
	quitApp: () => void;
	markAllNotesSeen: () => void;
	scrollToTop: () => void;
	markAppHidden: () => void;
	markAppShown: () => void;
	children: React.ReactNode;
}

export function AppError({ quitApp }: { quitApp: () => void }) {
	return (
		<div className="app-loading-message app-loading-text" role="alert">
			<h2>Gitnews ran into a problem.</h2>
			<p>Press Command-Q to quit, then reopen Gitnews.</p>
			<button className="btn--cancel quit-button" onClick={quitApp}>
				Quit Gitnews
			</button>
		</div>
	);
}

class AppWrapper extends React.Component<AppWrapperProps> {
	state = { hasError: false };

	static getDerivedStateFromError() {
		return { hasError: true };
	}

	componentDidCatch() {
		window.electronApi.logMessage('Failed to render Gitnews', 'error');
	}

	constructor(props: AppWrapperProps) {
		super(props);
		window.electronApi.onHide(() => {
			this.props.markAppHidden();
		});
		window.electronApi.onShow(() => {
			this.props.markAppShown();
		});
		window.electronApi.onClick(() => {
			this.props.markAllNotesSeen();
			this.props.scrollToTop();
		});
	}

	render() {
		if (this.state.hasError) {
			return <AppError quitApp={this.props.quitApp} />;
		}
		return this.props.children;
	}
}

const actions = {
	markAllNotesSeen,
	scrollToTop,
	markAppHidden,
	markAppShown,
};

export default connect(null, actions)(AppWrapper);
