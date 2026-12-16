interface WhatsAppConsentFieldProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  required?: boolean;
}

export function WhatsAppConsentField({
  checked,
  onChange,
  label = "Contact me on WhatsApp about this request",
  required,
}: WhatsAppConsentFieldProps) {
  return (
    <label className="flex items-center gap-2.5 text-sm text-[#5C635A]">
      <input
        type="checkbox"
        required={required}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-5 w-5 shrink-0 accent-[#3D5266]"
      />
      <span>{label}</span>
    </label>
  );
}
