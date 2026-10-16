import { Toaster as Sonner, toast } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  let currentTheme: "light" | "dark" | "system" = "system";
  try {
    const stored = typeof window !== "undefined" ? localStorage.getItem("mini_theme") : null;
    if (stored === "dark" || stored === "light") currentTheme = stored;
  } catch {}

  return (
    <Sonner
      theme={currentTheme}
      className="toaster group"
      position="bottom-center"
      duration={3200}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "mini-snackbar flex w-[calc(100vw-32px)] max-w-[420px] items-center gap-3 rounded-xl border px-4 py-3 text-[14px] leading-snug shadow-[0_6px_24px_rgba(0,0,0,0.28)] bg-[#2f3033] text-[#f1f3f4] border-[#3c3d40] dark:bg-[#e3e3e3] dark:text-[#1f1f1f] dark:border-transparent",
          title: "font-normal",
          description: "mt-0.5 text-[13px] opacity-75",
          icon: "hidden",
          actionButton: "ml-auto rounded-md px-2 py-1 text-[13px] font-medium text-[#8ab4f8] dark:text-[#0b57d0]",
          cancelButton: "ml-auto rounded-md px-2 py-1 text-[13px] font-medium opacity-80",
        },
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
