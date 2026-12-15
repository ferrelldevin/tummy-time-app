/**
 * Lesson files and the scene photos keep media paths from the site root ("/media/..."). The
 * demo build serves the app from a folder, so the folder goes in front.
 */
export function media(path: string): string {
  return `${import.meta.env.BASE_URL.replace(/\/$/, "")}${path}`;
}
