import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import type { Trek } from '@/types/content';

export function TrekItinerary({ itinerary }: { itinerary: Trek['itinerary'] }) {
  return (
    <Accordion type="single" collapsible>
      {itinerary.map(({ title, description }) => (
        <AccordionItem key={title} value={title}>
          <AccordionTrigger>{title}</AccordionTrigger>
          <AccordionContent>{description}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
