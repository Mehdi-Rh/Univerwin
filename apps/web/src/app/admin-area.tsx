import { AdminLayout } from '../layouts/AdminLayout';
import { RequireSession } from './RequireSession';

/** Loaded lazily: learners never download the admin bundle. */
export function AdminArea() {
  return <RequireSession>{(me) => <AdminLayout me={me} />}</RequireSession>;
}
