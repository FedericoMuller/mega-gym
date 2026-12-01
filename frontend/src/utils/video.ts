/**
 * RNF.2: el acceso a videos debe hacerse sin salir del sistema. YouTube solo
 * permite embeber desde /embed/<id>, así que las URLs de video normales
 * (watch?v=, youtu.be/) se convierten a esa forma antes de mostrarlas en el
 * iframe del modal.
 */
export function urlEmbebible(url: string): string {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.slice(1);
      return `https://www.youtube.com/embed/${id}`;
    }
    if (u.hostname.includes("youtube.com")) {
      const id = u.searchParams.get("v");
      if (id) return `https://www.youtube.com/embed/${id}`;
      if (u.pathname.startsWith("/embed/")) return url;
    }
    return url;
  } catch {
    return url;
  }
}
