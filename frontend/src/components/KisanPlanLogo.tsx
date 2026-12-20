type KisanPlanLogoProps = {
  theme: "light" | "dark";
  variant?: "full" | "icon";
};

export function KisanPlanLogo({ theme, variant = "full" }: KisanPlanLogoProps) {
  const src = variant === "icon"
    ? "/logo/kisanplan-icon.svg"
    : `/logo/kisanplan-logo-${theme}.svg`;

  return <img
    className={`kisanplan-logo ${variant === "icon" ? "icon-only" : ""}`}
    src={src}
    alt={variant === "icon" ? "KisanPlan" : ""}
    aria-hidden={variant === "full"}
  />;
}
