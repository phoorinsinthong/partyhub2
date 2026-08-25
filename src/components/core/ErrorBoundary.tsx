import React, { ReactNode } from 'react';
import { safeRemoveItem } from '@/utils/safeStorage';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '80vh',
          padding: '24px',
          textAlign: 'center',
          fontFamily: "'Nunito', sans-serif",
        }}>
          <div style={{ fontSize: '64px', marginBottom: '16px' }}>😵</div>
          <h2 style={{ fontSize: '22px', fontWeight: 900, color: '#f8fafc', marginBottom: '8px' }}>
            อุ๊ปส์! เกิดข้อผิดพลาด
          </h2>
          <p style={{ fontSize: '14px', color: '#94a3b8', marginBottom: '16px', maxWidth: '340px' }}>
            มีบางอย่างผิดพลาด ลองรีเฟรชหน้านี้อีกครั้งนะ
          </p>
          {this.state.error && (
            <div style={{
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.2)',
              borderRadius: '12px',
              padding: '10px 14px',
              fontSize: '11px',
              color: '#ef4444',
              marginBottom: '20px',
              maxWidth: '360px',
              wordBreak: 'break-word',
              fontFamily: 'monospace',
              textAlign: 'left',
            }}>
              <div style={{ fontWeight: 700, marginBottom: '4px' }}>{this.state.error.name}: {this.state.error.message}</div>
              {this.state.error.stack && (
                <div style={{ opacity: 0.7, fontSize: '10px', whiteSpace: 'pre-wrap', maxHeight: '120px', overflow: 'auto' }}>
                  {this.state.error.stack.split('\n').slice(1, 4).join('\n')}
                </div>
              )}
            </div>
          )}
          <button
            onClick={() => {
              if (this.props.onReset) {
                this.props.onReset();
              } else {
                // Clear every recovery key, not just partyhub_session —
                // useSessionRecovery restores lastPath/lastRoomId on boot, so
                // leaving them behind reloads straight back into the crash.
                ['partyhub_session', 'lastRoomId', 'lastPath', 'lastActiveTime'].forEach((k) =>
                  safeRemoveItem(k)
                );
                window.location.reload();
              }
            }}
            style={{
              padding: '14px 28px',
              borderRadius: '16px',
              border: 'none',
              background: 'linear-gradient(160deg, #6a9e5a 0%, #4d7a3f 100%)',
              color: 'white',
              fontWeight: 800,
              fontSize: '16px',
              fontFamily: "'Nunito', sans-serif",
              cursor: 'pointer',
              boxShadow: '0 4px 0 #3d6333, 0 6px 20px rgba(77,122,63,0.2)',
            }}
          >
            🔄 รีเฟรชหน้า
          </button>
          <button
            onClick={() => {
              ['partyhub_session', 'lastRoomId', 'lastPath', 'lastActiveTime'].forEach((k) =>
                safeRemoveItem(k)
              );
              // Escape hatch: boot clean at home even if the refresh above
              // crashes again on the same route.
              window.location.hash = '#/';
              window.location.reload();
            }}
            style={{
              padding: '10px 22px',
              borderRadius: '14px',
              border: '1px solid rgba(148,163,184,0.4)',
              background: 'transparent',
              color: '#94a3b8',
              fontWeight: 700,
              fontSize: '14px',
              fontFamily: "'Nunito', sans-serif",
              cursor: 'pointer',
            }}
          >
            🏠 กลับหน้าแรก
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
