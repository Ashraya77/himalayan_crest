import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function TrekSearch({ query = '' }: { query?: string }) {
  return (
    <form action="/treks" method="get" role="search" className="max-w-xl">
      <label htmlFor="trek-search" className="mb-2 block text-sm font-semibold">
        Trek name or region
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id="trek-search"
          name="q"
          type="search"
          defaultValue={query}
          maxLength={100}
          placeholder="Everest or Annapurna"
        />
        <Button type="submit">
          <Search aria-hidden="true" className="size-4" /> Search treks
        </Button>
      </div>
    </form>
  );
}
