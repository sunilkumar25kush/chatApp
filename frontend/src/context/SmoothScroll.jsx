import { createContext, useContext, useEffect } from 'react';
import PropTypes from 'prop-types';
import { useLocation } from 'react-router-dom';

const SmoothScrollContext = createContext({ lenis: null });

export function SmoothScrollProvider({ children }) {
  const location = useLocation();

  useEffect(() => {
    if (location.pathname !== '/chat' && !location.pathname.startsWith('/admin')) {
      window.scrollTo(0, 0);
    }
  }, [location.pathname]);

  return (
    <SmoothScrollContext.Provider value={{ lenis: null }}>
      {children}
    </SmoothScrollContext.Provider>
  );
}

SmoothScrollProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export function useSmoothScroll() {
  return useContext(SmoothScrollContext);
}
