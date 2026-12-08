export function VehicleDutyHint() {
  return (
    <div className="rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground space-y-1">
      <p>
        <span className="font-medium text-foreground">School name</span> is what staff and parents
        see — Bus 1, Bus 1A. Use a second name when the same metal runs another route at a later
        time.
      </p>
      <p>
        <span className="font-medium text-foreground">Registration</span> is the government plate
        (KA04MZ5255). You may reuse it on Bus 1A. Only one of those duties can have a live trip at
        a time.
      </p>
    </div>
  )
}
