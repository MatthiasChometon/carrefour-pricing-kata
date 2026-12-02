/** A cell with no value: a dash for the eye, the reason for a screen reader. */
export const NoValue = ({ label }: { label: string }): React.JSX.Element => (
  <>
    <span aria-hidden="true">—</span>
    <span className="sr-only">{label}</span>
  </>
);
