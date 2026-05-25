import { NotificationsContent } from '@/components/notifications/NotificationsContent';
import { PageHeader } from '@/components/shared/PageHeader';

export default function NotificationsPage() {
  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Notifications" description="Your recent submission, evaluation, and grade alerts." />
      <NotificationsContent />
    </div>
  );
}
