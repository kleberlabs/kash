export function BrandMark({ className = "w-9 h-9" }: { className?: string }) {
  return (
    <div
      className={`${className} rounded-2xl flex items-center justify-center shadow-sm overflow-hidden shrink-0`}
      style={{ background: "linear-gradient(135deg,#D7F120 0%,#a7c40d 100%)" }}
      aria-label="Kash"
    >
      <svg viewBox="0 0 64 64" fill="none" className="w-full h-full">
        <g transform="translate(8 8) scale(2)">
          <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09Z" fill="#141a05" />
          <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" fill="#141a05" />
          <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" fill="#141a05" />
          <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2Z" fill="#141a05" />
          <circle cx="15.2" cy="8.8" r="1.9" fill="#D7F120" />
        </g>
      </svg>
    </div>
  );
}
