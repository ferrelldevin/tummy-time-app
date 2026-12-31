import { useRef, useState } from "react";
import { Link as RouterLink } from "react-router";
import { Dialog } from "../components/Dialog";
import { Icon } from "../components/Icon";
import { fill } from "../log/format";
import { en } from "../strings/en";
import { BabyAvatar, babyWord } from "./BabyAvatar";
import { useBabies } from "./useBabies";
import { useAnswersHousekeeping } from "./useAnswersHousekeeping";

const t = en.babies;

/**
 * The round button at the top right once signed in (Devin's pick, Dec 30): it shows the picked
 * baby's icon, and opens "Who is this for?": switch babies, add one, the babies' own page, or the
 * account. With no baby yet it shows the person, as before, and the sheet offers "Add your baby".
 *
 * Loaded on its own after the first screen, with the log's copy of the babies; until then the
 * header shows the plain person button (components/AppShell.tsx).
 */
export function HeaderBabyButton({ current }: { current: boolean }) {
  const { showing, picked, pick, known, all } = useBabies();
  useAnswersHousekeeping(known, all);
  const [open, setOpen] = useState(false);
  // A link in the sheet moves to another screen: focus goes to that screen, not back here.
  const leaving = useRef(false);
  const close = () => {
    setOpen(false);
  };
  const leave = () => {
    leaving.current = true;
    setOpen(false);
  };
  // Until the babies have been read from the server once, the plain account link, as before:
  // a new phone must not offer "Add your baby" to a family that already has babies.
  if (!known) {
    return (
      <RouterLink
        to="/account"
        className="app-header__account"
        {...(current ? { "aria-current": "page" as const } : {})}
        aria-label={en.account.headerAccount}
      >
        <Icon name="user" size={22} filled />
      </RouterLink>
    );
  }
  return (
    <>
      <button
        type="button"
        className={picked ? "app-header__account app-header__account--baby" : "app-header__account"}
        aria-haspopup="dialog"
        aria-label={
          picked ? fill(t.headerButton, { baby: babyWord(picked) }) : t.headerButtonNoBaby
        }
        {...(current ? { "aria-current": "page" as const } : {})}
        onClick={() => {
          setOpen(true);
        }}
      >
        {picked ? <BabyAvatar baby={picked} size={40} /> : <Icon name="user" size={22} filled />}
      </button>
      <Dialog
        open={open}
        onClose={close}
        title={t.sheetTitle}
        variant="sheet"
        shouldRestoreFocus={() => {
          const back = !leaving.current;
          leaving.current = false;
          return back;
        }}
      >
        <ul className="sheet-list" role="list">
          {showing.map((baby) => {
            const isPicked = baby.id === picked?.id;
            return (
              <li key={baby.id}>
                <button
                  type="button"
                  className="sheet-row"
                  aria-pressed={isPicked}
                  onClick={() => {
                    pick(baby.id);
                    close();
                  }}
                >
                  <BabyAvatar baby={baby} />
                  <span className="sheet-row__words">
                    <span className="sheet-row__title">{babyWord(baby)}</span>
                    {isPicked ? null : <span className="sheet-row__hint">{t.tapToSwitch}</span>}
                  </span>
                  {isPicked ? <span className="sheet-row__mark">{t.picked}</span> : null}
                </button>
              </li>
            );
          })}
          <li>
            <RouterLink to="/babies/new" className="sheet-row" onClick={leave}>
              <span className="sheet-row__icon sheet-row__icon--add">
                <Icon name="plus" size={20} />
              </span>
              <span className="sheet-row__words">
                <span className="sheet-row__title">
                  {showing.length === 0 ? t.addFirstBaby : t.addBaby}
                </span>
                {showing.length === 0 ? (
                  <span className="sheet-row__hint">{t.addFirstBabyHint}</span>
                ) : null}
              </span>
            </RouterLink>
          </li>
          {showing.length > 0 ? (
            <li>
              <RouterLink to="/babies" className="sheet-row" onClick={leave}>
                <span className="sheet-row__icon">
                  <Icon name="pencil" size={20} />
                </span>
                <span className="sheet-row__words">
                  <span className="sheet-row__title">{t.manage}</span>
                  <span className="sheet-row__hint">{t.manageHint}</span>
                </span>
              </RouterLink>
            </li>
          ) : null}
          <li>
            <RouterLink to="/account" className="sheet-row" onClick={leave}>
              <span className="sheet-row__icon">
                <Icon name="user" size={20} />
              </span>
              <span className="sheet-row__words">
                <span className="sheet-row__title">{t.account}</span>
                <span className="sheet-row__hint">{t.accountHint}</span>
              </span>
            </RouterLink>
          </li>
        </ul>
      </Dialog>
    </>
  );
}
