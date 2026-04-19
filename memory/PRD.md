# Nutrilens — Apple-Inspired Food Analyzer

## Overview
Nutrilens is an Expo (React Native) mobile app that lets users scan any food via camera or gallery and get instant AI-powered analysis: nutrition, ingredients, allergens, and a 0–100 health score. Scans are saved and organized into daily meals with Apple Watch-style progress rings.

## Tech Stack
- **Frontend**: Expo SDK 54, React Native 0.81, Expo Router (file-based), react-native-svg, expo-image-picker, expo-haptics, expo-blur
- **Backend**: FastAPI, Motor (async MongoDB)
- **AI**: Google `gemini-2.5-flash` via `emergentintegrations` + Emergent LLM Universal Key
- **Database**: MongoDB (`scans` collection)

## Core Features
- **Scan**: Camera + Gallery input through bottom-sheet picker; AI nutrition analysis (calories, protein, carbs, fats, fiber, sugar), ingredients, allergens, and health score
- **History**: Searchable list of past scans grouped by date (Today / Yesterday / specific day)
- **Today**: Daily meal tracking (Breakfast / Lunch / Dinner / Snack) with nested progress rings and macro bars
- **Result Modal**: Hero image, large calorie/health metrics, macronutrient stack bar, ingredient + allergen pills, meal assignment, delete

## API Endpoints (prefix `/api`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/` | Health check |
| POST | `/analyze` | Analyze base64 food image |
| GET | `/scans?q=` | List scans (optional search) |
| GET | `/scans/{id}` | Get scan detail |
| PATCH | `/scans/{id}/meal` | Assign meal type |
| DELETE | `/scans/{id}` | Delete scan |
| GET | `/today` | Daily summary (meals + totals + goals) |

## Design System
Apple Health inspired: `#F2F2F7` grouped background, pure white cards (`rounded-[24px]`), subtle shadows, system SF stack typography, green accent `#34C759`, multi-color macros (calories red, protein blue, carbs orange, fats purple). Glassmorphism bottom tab bar.

## Environment
- `/app/backend/.env` → `MONGO_URL`, `DB_NAME`, `EMERGENT_LLM_KEY`
- `/app/frontend/.env` → `EXPO_PUBLIC_BACKEND_URL`

## 🚀 Smart Business Enhancement (Future)
**Subscription tier**: Unlimited scans + export to CSV/PDF + recipe suggestions based on scan history + AI meal coach (pairs well with premium users who track macros daily).
