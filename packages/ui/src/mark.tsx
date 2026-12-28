/** The Sellora sign: an S drawn as one ribbon of cloth, turning over in the middle. */
export function Mark({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 64 64" className={`shrink-0 ${className}`}>
      <rect width="64" height="64" rx="15.5" fill="var(--mark-ground, #00804a)" />
      <path d="M45 15.5C41.6 12.9 37.2 11.6 32.4 11.6c-8.6 0-15 4.6-15 11.3 0 5 3.4 8 9.6 9.6l8.4 2.1c3.2.8 4.6 1.9 4.6 3.9 0 2.700-2.800 4.500-7.300 4.500-4.600 0-8.700-1.600-12-4.500l-4.300 6.700c4.300 3.700 10.100 5.700 16.300 5.700 9.300 0 15.900-4.800 15.900-12.300 0-5.200-3.400-8.300-9.900-9.900l-8.300-2.100c-3.100-.8-4.500-1.900-4.500-3.700 0-2.500 2.600-4.100 6.700-4.100 3.300 0 6.500 1 9.300 2.900z" fill="#fff" />
      <path d="M26.900 32.500l8.500 2.100c3.200.8 4.600 1.900 4.600 3.900 0 .9-.3 1.700-.9 2.400 4.600-1.100 6.800-3.900 7.700-6.200-1.500-2.500-4.300-4.100-8.500-5.100l-8.300-2.100c-3.100-.8-4.500-1.900-4.500-3.700 0-.8.300-1.600.8-2.200-4.300 1-6.500 3.300-7.500 5.500 1.300 2.500 4 4.300 8.100 5.400z" fill="#a8e6c5" />
    </svg>
  );
}

export function Wordmark({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 font-semibold tracking-[-0.03em] ${className}`} style={{ fontSize: size * 0.68 }}>
      <Mark size={size} />
      Sellora AI
    </span>
  );
}
