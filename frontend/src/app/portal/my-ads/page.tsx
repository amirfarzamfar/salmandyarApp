'use client';

import { useQuery } from '@tanstack/react-query';
import { PatientProfileService } from '@/services/patient-profile.service';
import { MyAdListingsWorkspace, type MyAdListingsDefaults } from '@/components/ads/MyAdListingsWorkspace';
import { AdType } from '@/types/ad';

/** انواع آگهی مجاز برای متقاضیان خدمات و خانواده‌ها. */
const REQUESTER_ALLOWED_TYPES: AdType[] = [AdType.Care, AdType.MedicalService];

export default function PortalMyAdsPage() {
  const profileQuery = useQuery({
    queryKey: ['patient', 'profile', 'me'],
    queryFn: () => PatientProfileService.getMyProfile(),
    staleTime: 5 * 60 * 1000,
  });

  const profile = profileQuery.data;

  // فقط اطلاعات عمومی و غیرحساس تکمیل می‌شود؛ هیچ اطلاع پزشکی یا مشخصات هویتی بیمار
  // به‌صورت خودکار وارد محتوای عمومی آگهی نمی‌گردد.
  const defaults: MyAdListingsDefaults = {
    province: profile?.address?.state?.trim() || undefined,
    cityName: profile?.address?.city?.trim() || undefined,
  };

  return <MyAdListingsWorkspace variant="requester" allowedTypes={REQUESTER_ALLOWED_TYPES} defaults={defaults} />;
}
