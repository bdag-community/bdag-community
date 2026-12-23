import { ArrowUpRight } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/Button";
import { DEVELOPMENT_LINKS, DEVELOPMENT_SECTION } from "@/lib/content/site";

type Destination = keyof typeof DEVELOPMENT_LINKS;
const newTab = { target: "_blank", rel: "noopener noreferrer" } as const;

export function DevelopmentButton({
  destination,
  ...props
}: Pick<ButtonProps, "variant" | "size" | "className"> & { destination: Destination }) {
  const { href, label } = DEVELOPMENT_LINKS[destination];
  return (
    <Button
      {...props}
      {...newTab}
      href={href}
      trailingIcon={<ArrowUpRight className="size-4" aria-hidden />}
    >
      {label}
      <span className="sr-only">{DEVELOPMENT_SECTION.newTab}</span>
    </Button>
  );
}

export function DevelopmentLink({
  link,
  className,
}: {
  link: { href: string; label: string };
  className?: string;
}) {
  return (
    <a href={link.href} {...newTab} className={className}>
      {link.label}
      <ArrowUpRight className="ml-1 inline size-4 shrink-0" aria-hidden />
      <span className="sr-only">{DEVELOPMENT_SECTION.newTab}</span>
    </a>
  );
}
