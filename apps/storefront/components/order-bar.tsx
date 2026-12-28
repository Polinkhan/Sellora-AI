'use client';

import { useEffect, useState } from 'react';

/** Phone-only button that jumps to the order form, and gets out of the way once the form is on screen. */
export function OrderBar({ label }: { label: string }) {
  const [show, setShow] = useState(true);

  useEffect(() => {
    const form = document.getElementById('order');
    if (!form) return;
    // Counts as reached once the form is a quarter of the way up the screen. Once the order is placed, the form is gone and so is the button.
    const observer = new IntersectionObserver(([entry]) => setShow(!entry?.isIntersecting && form.isConnected), { rootMargin: '0px 0px -25% 0px' });
    observer.observe(form);
    return () => observer.disconnect();
  }, []);

  if (!show) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-10 bg-white/75 p-3 backdrop-blur-xl backdrop-saturate-150 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
      <a href="#order" className="flex h-13 items-center justify-center rounded-button bg-brand text-[17px] font-semibold text-white">{label}</a>
    </div>
  );
}
