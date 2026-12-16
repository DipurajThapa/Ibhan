import type { MediaAsset } from "@/config/media";
import { ArrowRight, Check } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export function PhotoCard({
  id,
  photo,
  sizes = "(max-width: 1024px) 100vw, 50vw",
  title,
  text,
  points,
  link,
}: {
  id?: string;
  photo: MediaAsset;
  sizes?: string;
  title: string;
  text: string;
  points?: readonly string[];
  link?: { label: string; href: string };
}) {
  return (
    <article
      id={id}
      className="flex h-full flex-col overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF]"
    >
      <div className="relative aspect-[16/10] w-full bg-[#EAE6DD]">
        <Image src={photo.src} alt={photo.alt} fill sizes={sizes} className="object-cover" />
      </div>
      <div className="flex flex-1 flex-col items-start p-6">
        <h3 className="text-xl font-semibold text-[#262924]">{title}</h3>
        <p className="mt-2 text-base leading-[1.65] text-[#5C635A]">{text}</p>
        {points && (
          <ul className="mt-5 space-y-2.5 text-base text-[#1E211D]">
            {points.map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <Check className="mt-1 h-4 w-4 shrink-0 text-[#3D5266]" aria-hidden="true" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        )}
        {link && (
          <div className="mt-auto pt-6">
            <Link href={link.href} className="btn btn-dark">
              <span>{link.label}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}
