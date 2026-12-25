/** Some parts are only downloaded when somebody needs them. If one does not arrive, the rest of the page stays as it is and the visitor is told. */
import { X } from 'lucide-react';
import { Component, Suspense, type ReactNode } from 'react';
import './Late.css';

interface Props {
  children: ReactNode;
  /** shown while the part is on its way */
  wait?: ReactNode;
  /** only for a part that is a window: closes it, so it can be opened again */
  onClose?: () => void;
  /** nobody asked for this window, so nobody has to hear that it is missing */
  quiet?: boolean;
}
export default class Late extends Component<Props, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { if (this.props.quiet) this.props.onClose?.(); }
  render() {
    const { children, wait = null, onClose, quiet } = this.props;
    if (!this.state.failed) return <Suspense fallback={wait}>{children}</Suspense>;
    if (quiet) return null;
    // The browser remembers that the file failed, so only loading the page again helps.
    const reload = <button type="button" className="btn compact" onClick={() => location.reload()}>Reload the page</button>;
    if (!onClose) return <section className="section wrap late" role="alert"><p>This part of the page did not load. Check your connection, then reload the page.</p>{reload}</section>;
    return (
      <div className="pop late late-pop" role="alert">
        <p>This did not load. Check your connection, then reload the page.</p>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close this message" title="Close"><X className="icon" /></button>
        {reload}
      </div>
    );
  }
}
