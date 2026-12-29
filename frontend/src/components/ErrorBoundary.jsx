import { RotateCw } from 'lucide-react';
import { Component } from 'react';
import { Button } from './Status';

/** Keeps one broken page, or a page that failed to download, from blanking the app. */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="card narrow center">
        <h1>This page could not open</h1>
        <p className="muted">Check your connection, then try again.</p>
        <Button icon={RotateCw} onClick={() => window.location.reload()}>Reload</Button>
      </section>
    );
  }
}
