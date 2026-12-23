import PropTypes from 'prop-types';
import { GoogleOAuthProvider } from '@react-oauth/google';

const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  '198016649152-gsu4t27m9o47ovbho2eg0fefr42588rq.apps.googleusercontent.com';

export default function GoogleOAuthWrapper({ children }) {
  if (!GOOGLE_CLIENT_ID) {
    return children;
  }

  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      {children}
    </GoogleOAuthProvider>
  );
}

GoogleOAuthWrapper.propTypes = {
  children: PropTypes.node.isRequired,
};
