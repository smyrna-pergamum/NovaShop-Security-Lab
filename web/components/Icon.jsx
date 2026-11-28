import React from 'react';

const paths = {
  search: 'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  shield: 'M12 3 3 7v5c0 5 9 9 9 9s9-4 9-9V7l-9-4M8 12l3 3 5-6',
  cart: 'M3 3h2l3 12h10l3-9H6M9 20h.01M18 20h.01',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8',
  check: 'M5 12l4 4L19 6',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5z',
  terminal: 'm5 7 5 5-5 5m8 0h6',
  reset: 'M3 10a9 9 0 1 1 1 8M3 3v7h7',
  close: 'm6 6 12 12M6 18 18 6',
  book: 'M12 5v16M3 3c4 0 6 1 9 3 3-2 5-3 9-3v16c-4 0-6 0-9 2-3-2-5-2-9-2z',
  flag: 'M5 21V3h14l-3 5 3 5H5',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18',
  plus: 'M12 5v14M5 12h14',
  arrowLeft: 'M19 12H5M11 6l-6 6 6 6',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  user: 'M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10',
  star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z',
  truck: 'M1 4h13v11H1zM14 8h4l3 3v4h-7M6.5 18a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3M18.5 18a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3',
};

export function Icon({name, size = 20}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name] || paths.shield} />
    </svg>
  );
}
