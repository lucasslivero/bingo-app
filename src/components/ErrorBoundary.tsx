import { Component, type ReactNode } from "react";

type Props = { children: ReactNode; onError?: () => void };

/** Renders nothing in place of children that crash, so the rest of the app keeps working. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
	state = { failed: false };

	static getDerivedStateFromError() {
		return { failed: true };
	}

	componentDidCatch() {
		this.props.onError?.();
	}

	render() {
		return this.state.failed ? null : this.props.children;
	}
}
