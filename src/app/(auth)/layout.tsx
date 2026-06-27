export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh flex items-center justify-center bg-[#EFEBE6] px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <a href="/" className="inline-block text-xl font-semibold text-[#1E2426] tracking-tight">
            clevvr.io
          </a>
          <p className="mt-1 text-xs text-[#6E7775]">AI Visibility Intelligence</p>
        </div>
        {children}
      </div>
    </div>
  );
}
