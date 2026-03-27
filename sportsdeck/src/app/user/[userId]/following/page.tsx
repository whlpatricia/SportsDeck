import UserConnectionListPageClient from '@/components/profile/UserConnectionListPageClient';

interface FollowingPageProps {
  params: Promise<{ userId: string }>;
}

export default async function FollowingPage({ params }: FollowingPageProps) {
  const { userId } = await params;

  return <UserConnectionListPageClient userId={userId} listType="following" />;
}
