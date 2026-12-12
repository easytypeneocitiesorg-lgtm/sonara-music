import { Component } from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('SONORA UI error:', error, info);
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="page">
          <div className="panel" style={{ marginTop: 40, maxWidth: 560 }}>
            <div className="row" style={{ gap: 10, marginBottom: 10 }}>
              <AlertTriangle size={16} />
              <div className="panel__title">This view could not be rendered</div>
            </div>
            <p className="panel__sub">
              Something went wrong while displaying this page. Your queue and library are safe. Reloading the view usually resolves it.
            </p>
            <div className="row" style={{ gap: 8, marginTop: 16 }}>
              <button type="button" className="btn btn--primary btn--sm" onClick={() => this.setState({ error: null })}>
                Try again
              </button>
              <button type="button" className="btn btn--outline btn--sm" onClick={() => window.location.reload()}>
                <RefreshCw size={13} /> Reload app
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
