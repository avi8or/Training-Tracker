import { useState, useCallback, useRef } from 'react';

export interface InputDialogState {
  message: string;
  defaultValue: string;
}

export function useInputDialog() {
  const [state, setState] = useState<InputDialogState | null>(null);
  const resolveRef = useRef<((value: string | null) => void) | null>(null);

  const prompt = useCallback((message: string, defaultValue = ''): Promise<string | null> => {
    return new Promise(resolve => {
      resolveRef.current = resolve;
      setState({ message, defaultValue });
    });
  }, []);

  const handleSubmit = useCallback((value: string) => {
    resolveRef.current?.(value);
    resolveRef.current = null;
    setState(null);
  }, []);

  const handleCancel = useCallback(() => {
    resolveRef.current?.(null);
    resolveRef.current = null;
    setState(null);
  }, []);

  return { state, prompt, handleSubmit, handleCancel };
}
