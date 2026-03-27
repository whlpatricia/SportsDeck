import ProfilePageClient from '@/components/profile/ProfilePageClient';

interface ProfilePageProps {
  params: Promise<{ userId: string }>;
}

export default async function UserProfilePage({ params }: ProfilePageProps) {
  const { userId } = await params;

  return <ProfilePageClient userId={userId} />;
}
