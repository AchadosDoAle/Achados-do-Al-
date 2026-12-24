export default function WhatsAppIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20.2 11.7a8.2 8.2 0 0 1-12.1 7.2L3.5 20l1.2-4.4a8.2 8.2 0 1 1 15.5-3.9Z" />
      <path d="M8.6 8.1c-.4 0-.8.5-.9 1.1-.1 1.3 1.3 3.3 3.1 4.7 1.7 1.3 3.3 1.6 3.9 1.2l.8-1.2-2-1-1 1.1c-1.3-.6-2.4-1.7-3-2.9l1-1-1-2.1Z" />
    </svg>
  );
}
