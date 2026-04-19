import { API_URL } from './theme';

export type Nutrition = {
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  sugar: number;
};

export type Scan = {
  id: string;
  food_name: string;
  description: string;
  nutrition: Nutrition;
  ingredients: string[];
  allergens: string[];
  health_score: number;
  confidence: number;
  image_base64?: string;
  meal_type?: string | null;
  created_at: string;
};

export type TodaySummary = {
  date: string;
  meals: Record<string, Scan[]>;
  totals: Nutrition;
  goals: Nutrition;
};

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HTTP ${res.status}: ${text}`);
  }
  return res.json();
}

export async function analyzeFood(
  imageBase64: string,
  mimeType = 'image/jpeg',
  mealType?: string | null,
): Promise<Scan> {
  const res = await fetch(`${API_URL}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      image_base64: imageBase64,
      mime_type: mimeType,
      meal_type: mealType ?? null,
    }),
  });
  return handle<Scan>(res);
}

export async function listScans(query?: string): Promise<Scan[]> {
  const url = new URL(`${API_URL}/api/scans`);
  if (query) url.searchParams.set('q', query);
  const res = await fetch(url.toString());
  return handle<Scan[]>(res);
}

export async function getScan(id: string): Promise<Scan> {
  const res = await fetch(`${API_URL}/api/scans/${id}`);
  return handle<Scan>(res);
}

export async function updateMeal(id: string, mealType: string): Promise<void> {
  const res = await fetch(`${API_URL}/api/scans/${id}/meal`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ meal_type: mealType }),
  });
  await handle(res);
}

export async function deleteScan(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/api/scans/${id}`, { method: 'DELETE' });
  await handle(res);
}

export async function getTodaySummary(): Promise<TodaySummary> {
  const res = await fetch(`${API_URL}/api/today`);
  return handle<TodaySummary>(res);
}
