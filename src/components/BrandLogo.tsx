import { LogoMode, SiteSettings } from '../types';

interface BrandLogoProps {
  settings: SiteSettings;
  mode?: LogoMode;
  variant?: 'default' | 'light';
  className?: string;
  heightClass?: string;
}

export function BrandLogo({
  settings,
  mode,
  variant = 'default',
  className = '',
  heightClass = 'h-10',
}: BrandLogoProps) {
  const activeMode = mode ?? settings.logoMode;

  if (activeMode === 'wordmark') {
    return (
      <span className={`inline-flex items-baseline gap-2 whitespace-nowrap shrink-0 ${className}`}>
        <span
          className={`font-display text-2xl font-bold tracking-tight ${
            variant === 'light' ? 'text-cream' : 'text-terracotta'
          }`}
        >
          {settings.brandName}
        </span>
        {settings.koreanName && (
          <span
            className={`text-xs font-medium tracking-wide ${
              variant === 'light' ? 'text-rose' : 'text-muted'
            }`}
          >
            {settings.koreanName}
          </span>
        )}
      </span>
    );
  }

  const srcMap: Record<Exclude<LogoMode, 'wordmark'>, string> = {
    horizontal:
      variant === 'light'
        ? '/assets/brand/haru-logo-light.png'
        : '/assets/brand/haru-logo-horizontal.png',
    stacked: '/assets/brand/haru-logo-stacked.png',
    icon: '/assets/brand/haru-icon.png',
    mono:
      variant === 'light'
        ? '/assets/brand/haru-logo-light.png'
        : '/assets/brand/haru-logo-mono.png',
  };

  return (
    <img
      src={srcMap[activeMode]}
      alt={`${settings.brandName} (${settings.koreanName})`}
      referrerPolicy="no-referrer"
      className={`${heightClass} w-auto object-contain select-none shrink-0 ${
        activeMode === 'icon' ? 'rounded-2xl' : ''
      } ${className}`}
    />
  );
}
