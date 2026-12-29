(() => {
  const ReactGlobal = window.React;
  if (!ReactGlobal) return;

  class MainErrorBoundary extends ReactGlobal.Component {
    constructor(props) {
      super(props);
      this.state = { hasError: false, message: '' };
    }

    static getDerivedStateFromError(error) {
      return {
        hasError: true,
        message: error && error.message ? error.message : 'Erreur inattendue',
      };
    }

    componentDidCatch(error, info) {
      console.error('MainErrorBoundary:', error, info);
    }

    render() {
      if (this.state.hasError) {
        return ReactGlobal.createElement(
          'div',
          { className: 'p-6 text-center text-red-400' },
          this.state.message
        );
      }
      return this.props.children;
    }
  }

  window.MainErrorBoundary = MainErrorBoundary;
})();
