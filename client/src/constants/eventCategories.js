export const EVENT_CATEGORIES = [
  { value: 'birthday', label: 'Birthday' },
  { value: 'anniversary', label: 'Anniversary' },
  { value: 'virtual', label: 'Virtual Event' },
  { value: 'hybrid', label: 'Hybrid Event' },
  { value: 'wedding', label: 'Wedding' },
  { value: 'concert', label: 'Concert' },
  { value: 'other', label: 'Others' },
];

export function getCategoryLabel(value) {
  return EVENT_CATEGORIES.find((c) => c.value === value)?.label || value;
}
