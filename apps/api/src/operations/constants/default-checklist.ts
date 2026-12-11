import { TripTaskCategory } from '../../generated/prisma/enums.js';

export const defaultChecklist = [
  {
    templateKey: 'travelers',
    title: 'Verify traveler information',
    category: TripTaskCategory.DOCUMENTATION,
    isRequired: true,
  },
  {
    templateKey: 'staff',
    title: 'Assign guides and porters',
    category: TripTaskCategory.BRIEFING,
    isRequired: true,
  },
  {
    templateKey: 'permits',
    title: 'Verify required permits',
    category: TripTaskCategory.PERMITS,
    isRequired: true,
  },
  {
    templateKey: 'accommodation',
    title: 'Confirm accommodation',
    category: TripTaskCategory.ACCOMMODATION,
    isRequired: true,
  },
  {
    templateKey: 'transport',
    title: 'Confirm transportation',
    category: TripTaskCategory.TRANSPORTATION,
    isRequired: true,
  },
  {
    templateKey: 'equipment',
    title: 'Check required equipment',
    category: TripTaskCategory.EQUIPMENT,
    isRequired: true,
  },
  {
    templateKey: 'emergency_contacts',
    title: 'Verify emergency contacts',
    category: TripTaskCategory.SAFETY,
    isRequired: false,
  },
  {
    templateKey: 'briefing',
    title: 'Complete pre-departure briefing',
    category: TripTaskCategory.BRIEFING,
    isRequired: true,
  },
  {
    templateKey: 'customer_payments',
    title: 'Review customer payment arrangements',
    category: TripTaskCategory.FINANCE,
    isRequired: false,
  },
  {
    templateKey: 'advances',
    title: 'Review staff and operational advances',
    category: TripTaskCategory.FINANCE,
    isRequired: false,
  },
] as const;

export const derivedTaskKeys = new Set<string>([
  'travelers',
  'staff',
  'permits',
  'emergency_contacts',
]);
