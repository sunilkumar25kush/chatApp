import PropTypes from 'prop-types';
import { SmoothScrollProvider } from '../context/SmoothScroll';
import Navbar from './Navbar';

export default function WebsiteShell({ children }) {
  return (
    <SmoothScrollProvider>
      <div className="app-container">
        <Navbar />
        <main style={{ minHeight: 'calc(100vh - 70px)' }}>
          {children}
        </main>
      </div>
    </SmoothScrollProvider>
  );
}

WebsiteShell.propTypes = {
  children: PropTypes.node.isRequired,
};
