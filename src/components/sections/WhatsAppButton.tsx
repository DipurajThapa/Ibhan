import { buildWhatsAppUrl } from "@/config/site";
import { MessageSquare } from "lucide-react";

interface WhatsAppButtonProps {
  message: string;
  label?: string;
  variant?: "accent" | "primary" | "dark";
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
    accent: "btn-brass",
    primary: "btn-dark",
    dark: "btn-light-outline",
  }[variant];

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`btn ${styles} ${className}`}
    >
      <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </a>
  );
}
