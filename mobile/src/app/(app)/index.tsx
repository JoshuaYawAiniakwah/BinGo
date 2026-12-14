import { useAuth } from '../../auth/AuthContext';
import { CollectorHome } from '../../collector/CollectorHome';
import { ResidentHome } from '../../resident/ResidentHome';

export default function HomeScreen() {
  const { user } = useAuth();
  if (!user) return null;
  return user.role === 'collector' ? <CollectorHome /> : <ResidentHome />;
}
