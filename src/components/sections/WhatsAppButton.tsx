import { buildWhatsAppUrl } from "@/config/site";
import { MessageSquare } from "lucide-react";

interface WhatsAppButtonProps {
  message: string;
  label?: string;
  variant?: "accent" | "primary" | "outline" | "dark";
  className?: string;
}

export function WhatsAppButton({
  message,
  label = "Talk to us on WhatsApp",
  variant = "accent",
  className = "",
}: WhatsAppButtonProps) {
  const href = buildWhatsAppUrl(message);

  const styles = {
    accent:
      "bg-[#D4943A] text-[#1E211D] hover:bg-[#C0822D] border border-transparent",
    primary:
      "bg-[#262924] text-[#F5F3EE] hover:bg-[#373B34] border border-transparent",
    outline:
      "border border-[#767D73] bg-[#FFFFFF] text-[#262924] hover:bg-[#EAE6DD]",
    dark:
      "border border-[#F5F3EE]/60 bg-transparent text-[#F5F3EE] hover:bg-[#F5F3EE]/10",
  }[variant];

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] px-5 py-2.5 text-base font-semibold transition-colors duration-150 ${styles} ${className}`}
    >
      <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </a>
  );
}
