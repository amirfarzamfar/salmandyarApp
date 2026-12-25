'use client';

import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export function HomeFooterLinks({ children }: { children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  return <>
    <button aria-controls="home-footer-links" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
      className="md:hidden flex items-center justify-between w-full py-3 mb-4 border-b border-slate-700 font-bold">
      دسترسی به خدمات و منابع <ChevronDown size={18} className={expanded ? 'rotate-180' : ''} />
    </button>
    <div id="home-footer-links" className={expanded ? 'contents' : 'hidden md:contents'}>{children}</div>
  </>;
}
