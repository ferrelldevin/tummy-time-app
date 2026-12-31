import { babyWord } from "../../babies/BabyAvatar";
import { useBabies } from "../../babies/useBabies";
import { Link, type LinkProps } from "../../components/Link";
import { startForState } from "../../plan/start-for";

/**
 * The link to "Getting started" from Home, Lessons and Your plan, once signed in (ADR 0026). With
 * two or more babies showing it names the picked baby, so the screen reads "Getting started for
 * Fox" and the answers saved are plainly Fox's. With one baby (or none) it is the plain link.
 */
export function GettingStartedLink(props: Omit<LinkProps, "to" | "state">) {
  const babies = useBabies();
  const baby = babies.many ? babies.picked : null;
  return (
    <Link
      {...props}
      to="/getting-started"
      {...(baby ? { state: startForState({ id: baby.id, word: babyWord(baby) }) } : {})}
    />
  );
}
