import { useController, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { conversionSchema } from "./schemas";
import { applyFieldErrors, Field } from "./Field";
import PackagePicker from "./PackagePicker";
import { useConvertInquiry } from "../query/mutations";
import { failedInDialog } from "../notifications";
import type { Inquiry } from "../model";

export default function ConvertInquiry({
  item,
  done,
  busy,
  cancel,
  setDirty,
}: {
  item: Inquiry;
  done: (message: string) => void;
  busy: boolean;
  cancel: () => void;
  setDirty: (value: boolean) => void;
}) {
  const mutation = useConvertInquiry();
  const {
    control,
    register,
    setError,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(conversionSchema),
    defaultValues: {
      packageId: item.packageId ?? "",
      startDate: item.preferredStartDate ?? "",
      endDate: item.preferredEndDate ?? "",
      groupSize: item.groupSize?.toString() ?? "",
      totalAmount: item.quotedAmount ?? "",
      currency: item.quotedCurrency ?? "",
    },
  });
  const { field } = useController({ name: "packageId", control });
  function input(
    name: "startDate" | "endDate" | "groupSize" | "totalAmount" | "currency",
    label: string,
    type = "text",
  ) {
    return (
      <Field label={label} error={errors[name]?.message}>
        {(a11y) => <input type={type} {...register(name)} {...a11y} />}
      </Field>
    );
  }
  const pending = busy || mutation.isPending;
  return (
    <form
      noValidate
      onChange={() => setDirty(true)}
      onSubmit={handleSubmit((fields) => {
        if (pending) return;
        mutation.mutate(
          {
            id: item.id,
            body: { ...fields, groupSize: Number(fields.groupSize) },
          },
          {
            onSuccess: ({ booking }) =>
              done(`Booking ${booking.bookingReference} created`),
            onError: (error) => {
              if (
                !applyFieldErrors(
                  error,
                  Object.keys(fields) as (keyof typeof fields)[],
                  setError,
                )
              )
                failedInDialog(error);
            },
          },
        );
      })}
    >
      <fieldset disabled={pending}>
        <legend>Convert to a pending booking</legend>
        <PackagePicker field={field} error={errors.packageId?.message} />
        <div className="pair">
          {input("startDate", "Start date", "date")}
          {input("endDate", "End date", "date")}
        </div>
        <div className="pair">
          {input("groupSize", "Travelers", "number")}
          {input("currency", "Currency")}
        </div>
        {input("totalAmount", "Total amount")}
        <div className="relatedRow">
          <button className="primary" disabled={pending}>
            Create booking
          </button>
          <button type="button" disabled={pending} onClick={cancel}>
            Back to inquiry
          </button>
        </div>
      </fieldset>
    </form>
  );
}
