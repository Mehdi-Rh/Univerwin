import { useMutation, useQueryClient } from '@tanstack/react-query';
import { authLogoutMutation } from '@univerwin/contracts/query';
import { useNavigate } from 'react-router';
import { LOGIN_PATH } from './session';

/** FR-AUTH-2: end the session, forget every cached answer, back to login. */
export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { mutate, isPending } = useMutation({
    ...authLogoutMutation(),
    onSettled: () => {
      queryClient.clear();
      void navigate(LOGIN_PATH, { replace: true });
    },
  });
  return { logout: () => mutate({}), isPending };
}
