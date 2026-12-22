'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getAuthToken } from '@/lib/api';

export function TopNavAuthLink() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    const sync = () => setSignedIn(Boolean(getAuthToken()));
    sync();
    window.addEventListener('examprep-auth-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('examprep-auth-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  if (signedIn) {
    return (
      <Link
        href="/profile"
        className="rounded-lg bg-[#4F46E5] px-4 py-2 text-white hover:bg-[#4338CA]"
      >
        Profile
      </Link>
    );
  }

  return (
    <Link
      href="/login"
      className="rounded-lg bg-[#4F46E5] px-4 py-2 text-white hover:bg-[#4338CA]"
    >
      Sign In
    </Link>
  );
}
