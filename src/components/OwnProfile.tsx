import { useMe } from "./ui/hooks";
/** Shown only to whoever owns the profile. */
export default function OwnProfile({ username }: { username: string }) {
  const me = useMe();
  return me?.username === username ? <a href="/cuenta?tab=ajustes" className="btn btn-line w-full sm:w-auto">Editar perfil</a> : null;
}
