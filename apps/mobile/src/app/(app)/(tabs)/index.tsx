import { useSession } from '@/lib/session';
import { ClientFeed } from '@/screens/ClientFeed';
import { CoachHome } from '@/screens/CoachHome';

export default function HomeScreen() {
  const { profile } = useSession();
  return profile?.role === 'coach' ? <CoachHome /> : <ClientFeed />;
}
