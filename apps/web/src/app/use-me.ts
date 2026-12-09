import { useQuery } from '@tanstack/react-query';
import { authGetMeOptions } from '@univerwin/contracts/query';

/** The logged-in user; kept until logout or a 401 clears the cache. */
export const useMe = () => useQuery({ ...authGetMeOptions(), staleTime: Infinity });
