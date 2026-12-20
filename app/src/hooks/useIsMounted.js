import { useEffect, useRef } from 'react';

/** 언마운트 후 setState 를 막기 위한 플래그 ref */
export default function useIsMounted() {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return mounted;
}
