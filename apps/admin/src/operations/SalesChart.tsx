import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { queries } from "./query/options";
import { date } from "./model";
import { State } from "./ui";

export default function SalesChart() {
  const result = useQuery(queries.sales);
  if (!result.data) return <State {...result} />;
  const {
    period,
    inquiryVolume,
    bookingVolume,
    inquiryConversionPercent,
    trends,
  } = result.data;
  if (!trends.length)
    return <p className="empty">No inquiries or bookings in this period.</p>;
  const daily = new Map(trends.map((row) => [row.day, row]));
  const data = [];
  for (
    const day = new Date(period.from + "T00:00:00Z");
    day.toISOString().slice(0, 10) <= period.to;
    day.setUTCDate(day.getUTCDate() + 1)
  ) {
    const key = day.toISOString().slice(0, 10);
    data.push(daily.get(key) ?? { day: key, inquiries: 0, bookings: 0 });
  }
  return (
    <div>
      <p>
        {date(period.from, true)} – {date(period.to, true)} · {inquiryVolume}{" "}
        inquiries · {bookingVolume} bookings
        {inquiryConversionPercent !== null &&
          ` · ${inquiryConversionPercent}% inquiry conversion`}
      </p>
      <ResponsiveContainer width="100%" height={250} minWidth={0}>
        <BarChart data={data}>
          <XAxis
            dataKey="day"
            tickFormatter={(day) => date(day)}
            minTickGap={20}
          />
          <YAxis allowDecimals={false} />
          <Tooltip labelFormatter={(day) => date(String(day), true)} />
          <Legend />
          <Bar
            dataKey="inquiries"
            name="Inquiries"
            fill="#296d8b"
            isAnimationActive={false}
          />
          <Bar
            dataKey="bookings"
            name="Bookings"
            fill="#b16332"
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
