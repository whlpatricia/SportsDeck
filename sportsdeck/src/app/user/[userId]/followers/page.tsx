import UserConnectionListPageClient from '@/components/profile/UserConnectionListPageClient';

interface FollowersPageProps {
  params: Promise<{ userId: string }>;
}

export default async function FollowersPage({ params }: FollowersPageProps) {
  const { userId } = await params;

  return <UserConnectionListPageClient userId={userId} listType="followers" />;
}
