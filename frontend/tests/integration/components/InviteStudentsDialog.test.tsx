import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { InviteStudentsDialog } from '@/components/classrooms/InviteStudentsDialog';

describe('InviteStudentsDialog', () => {
  it('parses newline and comma separated emails before submit', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();

    render(<InviteStudentsDialog onSubmit={onSubmit} />);

    await user.type(
      screen.getByLabelText(/student emails/i),
      'student1@example.com{enter}student2@example.com, student3@example.com',
    );

    await user.click(screen.getByRole('button', { name: /send invitations/i }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith([
        'student1@example.com',
        'student2@example.com',
        'student3@example.com',
      ]),
    );
  });
});
