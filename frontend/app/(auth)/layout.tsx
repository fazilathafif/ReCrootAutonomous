import { Logo } from '@/components/ui/Logo';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex">
      {/* Left brand panel — RecRoot teal → green */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-gradient-to-br from-primary-900 via-primary-700 to-brand-600 flex-col justify-between p-12 overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-20 left-20 w-72 h-72 bg-white rounded-full blur-3xl" />
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-brand-300 rounded-full blur-3xl" />
        </div>
        <div className="relative z-10">
          <div className="mb-16">
            <Logo iconSize={40} variant="dark" />
          </div>
          <h1 className="text-4xl font-bold text-white leading-tight mb-4">
            Hire smarter,<br />not harder.
          </h1>
          <p className="text-primary-100 text-lg leading-relaxed max-w-sm">
            AI-powered recruitment from sourcing to onboarding — with real-time insights at every step.
          </p>
        </div>
        <div className="relative z-10 grid grid-cols-3 gap-4">
          {[
            { value: '10x', label: 'Faster Screening' },
            { value: '42%', label: 'Less Time-to-Hire' },
            { value: '98%', label: 'Candidate Satisfaction' },
          ].map((stat) => (
            <div key={stat.label} className="bg-white/10 backdrop-blur rounded-2xl p-4">
              <div className="text-2xl font-bold text-white">{stat.value}</div>
              <div className="text-primary-100 text-xs mt-1">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex items-center justify-center p-8 bg-slate-50 dark:bg-slate-900">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
