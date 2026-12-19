export function SectionHeading({
  title,
  description,
  accent,
}: {
  title: string;
  description?: string;
  accent?: string;
}) {
  return (
    <div className="mb-8 max-w-3xl">
      {accent && <p className="font-editorial mb-3 text-2xl text-primary sm:text-3xl">{accent}</p>}
      <h2 className="text-heading-2 text-foreground">{title}</h2>
      {description && (
        <p className="text-body-lg mt-4 max-w-2xl text-muted-foreground">{description}</p>
      )}
    </div>
  );
}
