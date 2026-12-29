/** Guest contact is collected in the order form, without a separate sign-in step. */
export function GuestEmail({ label }: { label: string }) {
  return (
    <div className="sm:col-span-2">
      <label className="label" htmlFor="email">
        {label}
      </label>
      <input
        className="input"
        name="email"
        id="email"
        type="email"
        required
        autoComplete="email"
        maxLength={254}
      />
    </div>
  );
}
