import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || '页面渲染遇到临时异常',
    };
  }

  componentDidCatch(error: Error) {
    console.error('[WenApp] Uncaught render error:', error);
  }

  handleReload = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('_r', String(Date.now()));
    window.location.replace(url.toString());
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          background: '#f7f2e7',
          color: '#231d17',
          fontFamily: '"PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: '420px',
            width: '100%',
            background: '#fffdf7',
            border: '1px solid #dfd3bc',
            borderRadius: '18px',
            padding: '28px 24px',
            textAlign: 'center',
            boxShadow: '0 12px 32px rgba(35, 29, 23, 0.08)',
          }}
        >
          <div
            style={{
              width: '52px',
              height: '52px',
              margin: '0 auto 14px',
              borderRadius: '12px',
              background: '#9a3328',
              color: '#fffdf7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '26px',
              fontWeight: 700,
              fontFamily: '"Songti SC", "Noto Serif SC", Georgia, serif',
            }}
          >
            温
          </div>
          <h1 style={{ fontSize: '18px', fontWeight: 700, margin: '0 0 8px' }}>
            展厅页面加载遇到波动
          </h1>
          <p style={{ fontSize: '13px', color: '#665a4c', lineHeight: 1.6, margin: '0 0 18px' }}>
            可能是站点刚刚更新版本或当前移动网络抖动所致，点击下方按钮即可恢复正常浏览。
          </p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
            <button
              type="button"
              onClick={this.handleReload}
              style={{
                border: 'none',
                borderRadius: '10px',
                background: '#9a3328',
                color: '#fff',
                padding: '10px 18px',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              立即刷新恢复
            </button>
            <a
              href="/"
              style={{
                border: '1px solid #dfd3bc',
                borderRadius: '10px',
                background: '#f7f2e7',
                color: '#231d17',
                padding: '10px 16px',
                fontSize: '14px',
                textDecoration: 'none',
              }}
            >
              返回首页
            </a>
          </div>
        </div>
      </div>
    );
  }
}
