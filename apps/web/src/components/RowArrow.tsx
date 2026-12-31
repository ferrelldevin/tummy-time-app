import { Icon } from "./Icon";

/**
 * The arrow at the end of a row that opens its own screen (a time in the log, a person in Who is
 * logging, a page from Your account). The row's link holds the words and, through .row-link,
 * takes a press anywhere on the row; the arrow only shows that the row opens something.
 */
export function RowArrow() {
  return (
    <span className="row-go" aria-hidden="true">
      <Icon name="arrowRight" />
    </span>
  );
}
