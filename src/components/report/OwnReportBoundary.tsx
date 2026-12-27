'use client';

import { Component, type ReactNode } from 'react';

/** Around our own report design. When it can't be drawn, the page shows the provider's original
 *  instead (onFail), so a buyer never ends on an error page. */
export default class OwnReportBoundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFail();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
