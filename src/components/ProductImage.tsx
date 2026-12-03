import React, { useEffect, useState } from 'react';
import type { Product } from '../types/store';
import { generateRecoloredImageUrl } from '../utils/colorRecolor';
import { computeColorPresentation, resolveColorHex } from '../utils/commerce';

interface ProductImageProps {
  product: Pick<
    Product,
    'title' | 'imageUrl' | 'silhouette' | 'colors' | 'colorHexes' | 'colorImages'
  >;
  selectedColor?: string;
  angle?: number;
  className?: string;
}

function resolveCustomColorImage(
  colorImages: Record<string, string> | undefined,
  activeColor: string
): string {
  if (!colorImages) return '';
  if (colorImages[activeColor]?.trim()) return colorImages[activeColor].trim();
  const matchedKey = Object.keys(colorImages).find(
    (k) => k.toLowerCase() === activeColor.trim().toLowerCase()
  );
  return matchedKey ? colorImages[matchedKey]?.trim() || '' : '';
}

export const ProductImage: React.FC<ProductImageProps> = ({
  product,
  selectedColor,
  angle = 0,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [recoloredSrc, setRecoloredSrc] = useState<string | null>(null);

  const primaryColor = product.colors[0] || 'Obsidian';
  const activeColor = selectedColor || primaryColor;
  const primaryHex = resolveColorHex(primaryColor, product.colorHexes);
  const swatchHex = resolveColorHex(activeColor, product.colorHexes);
  const customColorImage = resolveCustomColorImage(product.colorImages, activeColor);
  const resolvedSrc = customColorImage || product.imageUrl;

  const isPrimaryColor =
    activeColor.trim().toLowerCase() === primaryColor.trim().toLowerCase() ||
    Boolean(customColorImage) ||
    swatchHex.toLowerCase() === primaryHex.toLowerCase();

  const presentation = computeColorPresentation(swatchHex, isPrimaryColor);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedSrc]);

  useEffect(() => {
    let active = true;
    if (isPrimaryColor || !resolvedSrc) {
      setRecoloredSrc(null);
      return () => {
        active = false;
      };
    }

    generateRecoloredImageUrl(resolvedSrc, primaryHex, swatchHex, product.silhouette, 640).then(
      (generated) => {
        if (active) {
          setRecoloredSrc(generated);
        }
      }
    );

    return () => {
      active = false;
    };
  }, [isPrimaryColor, resolvedSrc, primaryHex, swatchHex, product.silhouette]);

  // Subtle angle crop/zoom transformations so all 4 gallery frames offer distinct perspective
  const angleClasses = [
    'object-cover object-center',
    'object-cover object-top scale-110',
    'object-cover object-bottom scale-115',
    'object-cover object-center contrast-[1.06]',
  ];

  if (!resolvedSrc || imgFailed) {
    return (
      <div
        data-active-color={activeColor}
        data-color-hex={swatchHex}
        className={`relative flex h-full w-full flex-col items-center justify-center bg-[#F8DCE4] p-6 text-center ${className}`}
      >
        <div
          className="mb-3 h-24 w-20 border border-[#1E1417]/15 transition-colors duration-300"
          style={{ backgroundColor: swatchHex }}
          aria-hidden="true"
        />
        <span className="font-serif text-base text-[#1E1417]">{product.title}</span>
        <span className="mt-1 text-[11px] uppercase tracking-[0.16em] text-[#665156]">
          {activeColor}
        </span>
      </div>
    );
  }

  const useCanvasResult = !isPrimaryColor && Boolean(recoloredSrc);
  const displaySrc = useCanvasResult && recoloredSrc ? recoloredSrc : resolvedSrc;
  const applyCssFallback = !isPrimaryColor && !useCanvasResult && presentation.isShifted;

  return (
    <div
      data-active-color={activeColor}
      data-color-hex={swatchHex}
      data-recolored={
        customColorImage
          ? 'custom-photo'
          : isPrimaryColor
            ? 'original'
            : useCanvasResult
              ? 'canvas'
              : 'css'
      }
      className="relative h-full w-full overflow-hidden"
    >
      <img
        src={displaySrc}
        alt={`${product.title} in ${activeColor}`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        style={applyCssFallback ? { filter: presentation.filter } : undefined}
        className={`h-full w-full transition-all duration-300 ${angleClasses[angle] || angleClasses[0]} ${className}`}
      />
      {applyCssFallback && presentation.colorLayerOpacity > 0 && (
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            backgroundColor: presentation.hex,
            mixBlendMode: 'color',
            opacity: presentation.colorLayerOpacity,
          }}
          aria-hidden="true"
        />
      )}
      {applyCssFallback && presentation.shadeLayerOpacity > 0 && (
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            backgroundColor: presentation.hex,
            mixBlendMode: presentation.shadeBlendMode,
            opacity: presentation.shadeLayerOpacity,
          }}
          aria-hidden="true"
        />
      )}
    </div>
  );
};
