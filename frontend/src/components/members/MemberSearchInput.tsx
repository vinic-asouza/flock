'use client';

import { useEffect, useState, useRef } from 'react';
import { Search } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';

interface MemberSearchInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  isLoading?: boolean;
  placeholder?: string;
}

export function MemberSearchInput({ id, value, onChange, isLoading = false, placeholder = 'Busque por nome ou contato' }: MemberSearchInputProps) {
  const [input, setInput] = useState(value);
  const [isSearching, setIsSearching] = useState(false);
  const onChangeRef = useRef(onChange);

  // Atualizar a ref quando onChange mudar
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    setInput(value);
  }, [value]);

  useEffect(() => {
    if (input === value) {
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const handler = setTimeout(() => {
      onChangeRef.current(input);
      setIsSearching(false);
    }, 500);
    return () => {
      clearTimeout(handler);
    };
  }, [input, value]);

  return (
    <div className="relative w-full h-11">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-500 pointer-events-none">
        {isSearching || isLoading ? (
          <Spinner size="sm" />
        ) : (
          <Search size={18} />
        )}
      </span>
      <input
        id={id}
        type="text"
        className="h-11 pl-10 pr-4 w-full border border-primary/10 rounded-lg bg-white text-brand-700 text-sm placeholder:text-brand-500 focus:outline-none focus:ring-0 hover:border-primary/15 transition-colors disabled:opacity-50 disabled:cursor-not-allowed box-border"
        placeholder={placeholder}
        value={input}
        onChange={e => setInput(e.target.value)}
        autoComplete="off"
        disabled={isLoading}
      />
      {(isSearching || isLoading) && (
        <div className="absolute right-3 top-1/2 -translate-y-1/2">
          <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
        </div>
      )}
    </div>
  );
} 