import { date, type Booking } from "./model";
import { Badge, Icon } from "./ui";
import type { Open } from "./Overview";

export default function BookingRow({
  item,
  open,
}: {
  item: Booking;
  open: Open;
}) {
  return (
    <button className="entry" onClick={() => open({ kind: "Booking", item })}>
      <span className="grow">
        <b>{item.packageTitleSnapshot}</b>
        <small>
          {item.bookingReference} · {item.groupSize} travelers ·{" "}
          {date(item.startDate, true)}
        </small>
      </span>
      <Badge status={item.status} />
      <Icon name="next" />
    </button>
  );
}
