declare module 'react' {
  interface InputHTMLAttributes<T> {
    /** Safari turns the checkbox into a switch. */
    switch?: '';
  }
}

/**
 * Safari gives a site no way to shake an iPhone, but the phone ticks when a finger flips a switch. This one
 * lies unseen over a button, which takes the tap as always. The flip is a click of its own, and stops here so
 * that the button does not count it as a second tap.
 */
export function Tick() {
  return (
    <label className="tick" aria-hidden="true">
      <input type="checkbox" switch="" onClick={(event) => event.stopPropagation()} />
    </label>
  );
}
