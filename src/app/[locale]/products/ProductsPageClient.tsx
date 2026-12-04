"use client";

import { useTranslations } from 'next-intl';
import { useRecentlyViewed } from '@/hooks/useRecentlyViewed';
import { RecentlyViewedCarousel } from '@/components/RecentlyViewedCarousel';

export default function ProductsPageClient() {
  const t = useTranslations('product');
  const { recentlyViewed } = useRecentlyViewed();

  return (
    <RecentlyViewedCarousel
      products={recentlyViewed.slice(0, 8)}
      title={t('recently_viewed')}
      maxVisible={4}
    />
  );
}
