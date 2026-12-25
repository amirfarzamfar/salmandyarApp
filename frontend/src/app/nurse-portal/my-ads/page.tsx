'use client';

import { useQuery } from '@tanstack/react-query';
import { caregiverProfileService } from '@/services/caregiver-profile.service';
import { MyAdListingsWorkspace, type MyAdListingsDefaults } from '@/components/ads/MyAdListingsWorkspace';
import { AdType } from '@/types/ad';

/** انواع آگهی مجاز برای درمانگران و ارائه‌دهندگان خدمات. */
const CAREGIVER_ALLOWED_TYPES: AdType[] = [
  AdType.Care,
  AdType.MedicalService,
  AdType.Employment,
  AdType.Cooperation,
];

export default function NurseMyAdsPage() {
  const profileQuery = useQuery({
    queryKey: ['caregiver', 'profile', 'me'],
    queryFn: () => caregiverProfileService.getMyProfile(),
    staleTime: 5 * 60 * 1000,
  });

  const profile = profileQuery.data;

  const defaults: MyAdListingsDefaults = {
    advertiserName: [profile?.firstName, profile?.lastName].filter(Boolean).join(' ').trim() || undefined,
    publicPhone: profile?.mobileNumber?.trim() || undefined,
    province: profile?.province?.trim() || undefined,
    cityName: profile?.city?.trim() || undefined,
  };

  return <MyAdListingsWorkspace variant="caregiver" allowedTypes={CAREGIVER_ALLOWED_TYPES} defaults={defaults} />;
}
