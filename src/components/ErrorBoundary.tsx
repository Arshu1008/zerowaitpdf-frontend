import { Component, type ReactNode } from 'react'

export default class ErrorBoundary extends Component<{ children: ReactNode; label?: string }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="panel" role="alert">
        <h2>Something went wrong{this.props.label ? ` in ${this.props.label}` : ''}</h2>
        <p className="muted">The page hit an unexpected problem. Your files on the server are not affected.</p>
        <button className="btn primary" onClick={() => this.setState({ error: null })}>Try again</button>
      </div>
    )
  }
}
