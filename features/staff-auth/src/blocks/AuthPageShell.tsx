import type { ReactNode } from "react";

export interface AuthPageShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

/** Shared Tailwind shell (signin-1 / forgot-password-1 layout). */
export function AuthPageShell({ title, subtitle, children, footer }: AuthPageShellProps) {
  return (
    <section className="bg-gray-50 dark:bg-gray-950">
      <div className="flex items-center justify-center md:min-h-screen">
        <div className="w-full max-w-md rounded-lg px-4 py-14 md:px-6 md:py-20">
          <div className="flex justify-center mb-6">
            <img
              className="mr-2 h-8 w-8"
              src={`${import.meta.env.BASE_URL}favicon.svg`}
              width={32}
              height={32}
              alt=""
            />
            <h2 className="text-center text-gray-900 dark:text-white text-xl font-semibold">
              AICO Portal
            </h2>
          </div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white text-center mb-2">
            {title}
          </h1>
          <p className="text-md text-center text-gray-700 dark:text-gray-300">{subtitle}</p>
          <div className="mt-6">{children}</div>
          {footer ? <div className="mt-6">{footer}</div> : null}
        </div>
      </div>
    </section>
  );
}