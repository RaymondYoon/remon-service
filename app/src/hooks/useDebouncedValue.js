import { useEffect, useState } from 'react';

/** value 가 delay(ms) 동안 바뀌지 않으면 그 값을 반환 */
export default function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
