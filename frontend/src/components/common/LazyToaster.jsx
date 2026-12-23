import { useEffect, useState } from 'react';
import { AppGooeyToaster, subscribeToastActivation } from '../../utils/toast';

export default function LazyToaster() {
  const [activated, setActivated] = useState(false);

  useEffect(() => {
    return subscribeToastActivation(() => setActivated(true));
  }, []);

  if (!activated) return null;
  return <AppGooeyToaster />;
}
