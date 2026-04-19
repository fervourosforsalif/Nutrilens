// Shared theme tokens — Apple-inspired Light aesthetic
export const theme = {
  colors: {
    background: '#F2F2F7',
    surface: '#FFFFFF',
    primary: '#34C759',
    secondary: '#007AFF',
    calories: '#FF3B30',
    protein: '#32ADE6',
    carbs: '#FF9500',
    fats: '#AF52DE',
    fiber: '#30B0C7',
    textPrimary: '#000000',
    textSecondary: '#8E8E93',
    textTertiary: '#C7C7CC',
    border: 'rgba(0,0,0,0.06)',
    separator: 'rgba(60,60,67,0.12)',
    groupedBg: '#F2F2F7',
    danger: '#FF3B30',
  },
  radius: {
    sm: 10,
    md: 16,
    lg: 20,
    xl: 24,
    pill: 999,
  },
  shadow: {
    card: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 12,
      elevation: 2,
    },
    float: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.12,
      shadowRadius: 24,
      elevation: 8,
    },
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
  },
};

export const mealColors: Record<string, string> = {
  breakfast: '#FF9500',
  lunch: '#34C759',
  dinner: '#AF52DE',
  snack: '#32ADE6',
};

export const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
