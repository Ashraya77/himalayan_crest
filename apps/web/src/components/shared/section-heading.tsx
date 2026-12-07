export function SectionHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mb-5 max-w-2xl">
      <h2 className="font-serif text-3xl leading-tight sm:text-4xl">{title}</h2>
      {description && <p className="mt-2 text-muted-foreground">{description}</p>}
    </div>
  );
}
