// Labels mirror apps/studio/src/schemas/documents/menu-product.ts option lists
export const ALLERGEN_LABELS: Record<string, [string, string]> = {
  dairy: ['Dairy', 'ألبان'],
  gluten: ['Gluten', 'غلوتين'],
  eggs: ['Eggs', 'بيض'],
  'tree-nuts': ['Tree nuts', 'مكسرات'],
  peanuts: ['Peanuts', 'فول سوداني'],
  soy: ['Soy', 'صويا'],
  sesame: ['Sesame', 'سمسم'],
  fish: ['Fish', 'سمك'],
  shellfish: ['Shellfish', 'محار'],
  sulphites: ['Sulphites', 'كبريتيت'],
};

export const DIET_LABELS: Record<string, [string, string, string]> = {
  vegan: ['Vegan', 'نباتي صرف', '🌱'],
  vegetarian: ['Vegetarian', 'نباتي', '🥬'],
  halal: ['Halal', 'حلال', '✓'],
  'gluten-free': ['Gluten-free', 'خالٍ من الغلوتين', '🌾'],
  'sugar-free': ['Sugar-free', 'خالٍ من السكر', '⊘'],
  'dairy-free': ['Dairy-free', 'خالٍ من الألبان', '🥛'],
};

export const label = (map: Record<string, string[]>, key: string, isAr: boolean) =>
  map[key] ? map[key][isAr ? 1 : 0] : key;

export const priceText = (aed: number, isAr: boolean) => (isAr ? `${aed} د.إ` : `AED ${aed}`);
