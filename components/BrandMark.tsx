export function BrandMark({ className = "w-9 h-9" }: { className?: string }) {
  // Simple local "K" mark inspired by Pierre's lime accent (not their logo asset)
  return (
    <div className={`${className} rounded-2xl flex items-center justify-center font-extrabold text-[#151a05] shadow-sm`} style={{ background: "linear-gradient(135deg,#D7F120 0%,#b8d40f 100%)" }}>
      K
    </div>
  );
}
