import { ArrowUpRight } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/Button";
import { STAKING_LINKS, STAKING_PAGE } from "@/lib/content/site";

type Props = Pick<ButtonProps, "variant" | "size" | "className"> & {
  destination: keyof typeof STAKING_LINKS;
};

export function StakingButton({ destination, ...props }: Props) {
  const { href, label } = STAKING_LINKS[destination];
  return (
    <Button
      {...props}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      trailingIcon={<ArrowUpRight className="size-4" aria-hidden />}
    >
      {label}
      <span className="sr-only">{STAKING_PAGE.newTab}</span>
    </Button>
  );
}
