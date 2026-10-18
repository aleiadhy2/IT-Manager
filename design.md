# Visual Identity & Design System

## 1. Overall Design Philosophy
- **Style**: Soft, modern, glassmorphic, friendly
- **Mood**: Calm, healthy, approachable, premium
- **Corner radius**: Generous — everything is heavily rounded
  - Large cards: 20–24px
  - Medium cards: 16–18px
  - Small cards / stat boxes: 12–14px
  - Buttons (primary CTA): 14–16px
  - Pill tags / chips: 999px (fully rounded)
  - Bottom navigation bar: 20–24px (floating pill shape)
- **Shadows**: Very soft, diffuse, low-opacity
- **Background**: Full-screen soft gradient (cool blue → warm lavender/pink)
  `linear-gradient(135deg, #E8F0FE 0%, #F0E6FA 50%, #FDE8F0 100%)`

## 2. Color Palette
### 2.1 Background Gradient
- Start (top-left): `#E8F0FE` (Soft sky blue)
- Mid: `#F0E6FA` (Lavender transition)
- End (bottom-right): `#FDE8F0` (Soft blush pink)

### 2.2 Primary & Accent Colors
- `primaryBlue`: `#4A90D9` - Active states, primary buttons, links
- `primaryBlueLight`: `#D6E8FA` - Card backgrounds, highlights
- `accentPurple`: `#B8A9E8` - Secondary elements, icons
- `accentPurpleLight`: `#EDE6FA` - Card backgrounds
- `accentPink`: `#F4A0B5` - Warm accents, badges
- `accentPinkLight`: `#FDE8EF` - Card backgrounds
- `accentGreen`: `#7BC67E` - Success states, healthy indicators
- `accentGreenLight`: `#E0F5E1` - Card backgrounds
- `accentOrange`: `#F4A261` - Warm highlights
- `accentOrangeLight`: `#FDEBD0` - Card backgrounds
- `accentYellow`: `#FFD93D` - Rating indicators, level badges
- `accentYellowLight`: `#FFF8DC` - Card backgrounds

### 2.3 Neutral / Text Colors
- `textPrimary`: `#1A1A2E` - Headlines, titles, bold text
- `textSecondary`: `#4A4A5A` - Body text, descriptions
- `textTertiary`: `#8E8E93` - Hints, metadata
- `textOnDark`: `#FFFFFF` - Text on dark backgrounds

### 2.4 Surface & Card Colors
- `cardWhite`: `#FFFFFF` (opacity 0.85 - 0.95)
- `cardFrosted`: `#FFFFFF` (opacity 0.70 - 0.80)
- `cardTranslucent`: `#FFFFFF` (opacity 0.45 - 0.60)
- `glassButton`: `#FFFFFF` (opacity 0.55 - 0.65)

### 2.5 Button Gradients
- Primary CTA Button: Gradient `#C4B5E8` to `#E8C4D8` or solid `#4A90D9`
- Secondary Button: `#2196F3` / Glass frosted
- Dark Button: `#2D2D3F`
- Ghost Button: White 0.70 with 1px border

## 3. Strict Compliance Rules
- Background is ALWAYS the 3-stop gradient, never a solid color.
- Every card has white background with opacity <= 0.95.
- Glass overlays use backdrop blur >= 8px.
- Borders on glass elements are white at 35-50% opacity.
- Primary blue #4A90D9 is reserved for active states and primary actions.
- Text never uses pure black #000000 — always #1A1A2E or lighter.
- Full Arabic RTL support with Cairo / Plus Jakarta Sans.
