'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';

export function UserStatusToggle({
  isActive,
  onToggle,
}: {
  isActive: boolean;
  onToggle: (nextValue: boolean) => Promise<unknown> | unknown;
}) {
  const [loading, setLoading] = useState(false);

  return (
    <Button
      variant={isActive ? 'outline' : 'secondary'}
      size="sm"
      loading={loading}
      onClick={async () => {
        setLoading(true);
        try {
          await onToggle(!isActive);
        } finally {
          setLoading(false);
        }
      }}
    >
      {isActive ? 'Active' : 'Inactive'}
    </Button>
  );
}
