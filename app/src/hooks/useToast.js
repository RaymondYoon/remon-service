import { useCallback, useEffect, useRef, useState } from 'react';

const DEFAULT_DURATION_MS = 2200;

/** 잠깐 떴다 사라지는 토스트 메시지 상태 (<Toast message={message} /> 와 함께 사용) */
export default function useToast(duration = DEFAULT_DURATION_MS) {
  const [message, setMessage] = useState('');
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const showToast = useCallback((text) => {
    clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(''), duration);
  }, [duration]);

  return { message, showToast };
}
