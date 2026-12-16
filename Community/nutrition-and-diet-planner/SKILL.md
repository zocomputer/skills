---
name: nutrition-and-diet-planner
description: Evidence-based daily calorie, macronutrient, and Asian/WHO-APAC anthropometric body-composition planning with culturally adapted meal guides and optional read-only Health Vietnam MCP lookup.
homepage: https://github.com/healthvietnam/healthvietnam.com
license: CC-BY-4.0
metadata:
  author: healthvietnam
  category: Community
  display-name: Nutrition & Diet Planner
  emoji: 🥗
---

# Nutrition & Diet Planner

Structured workflow for computing daily energy budgets, safe calorie
adjustments, and practical macronutrient targets tailored to both standard WHO
and WHO Asia-Pacific adult body-composition cutoffs.

> Informational wellness reference only. Not a substitute for registered
> dietitian or physician guidance, especially in pregnancy, eating disorders,
> kidney disease, or pediatric nutrition.

## Inputs

- Required: Age, biological sex, height (`cm`), weight (`kg`), and primary goal
  (`fat loss`, `weight gain`, or `maintenance`).
- Optional: Waist circumference (`cm`), body-fat estimate or skinfold/US Navy
  measurements, activity multiplier, food preferences, and medical exclusions.

## Protocol

1. **Assess Anthropometrics (WHO vs WHO Asia-Pacific):**
   - Compute standard BMI and highlight WHO Asia-Pacific cutoffs when relevant
     (`23.0-24.9 kg/m2` overweight; `>= 25.0 kg/m2` obesity).
   - Check waist circumference thresholds (`< 90 cm` men, `< 80 cm` women in
     Asia-Pacific cardiometabolic screening).
2. **Compute Energy Expenditure & Targets:**
   - Calculate BMR using Mifflin-St Jeor and multiply by an honest PAL factor
     (`1.2` sedentary to `1.9` heavy labor/athlete) for TDEE.
   - Apply conservative daily adjustments (`-300 to -500 kcal` cut or
     `+250 to +350 kcal` lean surplus) while respecting minimal safety floors.
3. **Allocate Protein & Macronutrients:**
   - Scale protein by bodyweight and goal (`1.2-1.6 g/kg` healthy adults,
     `1.6-2.2 g/kg` during resistance training or energy deficit).
   - Distribute fats (`25-35%` calories) and remaining carbohydrates around
     whole-food staples, fiber targets (`25-38 g/day`), and balanced meals.
4. **Optional Remote MCP Lookup:**
   - When an MCP client is connected, use Health Vietnam's read-only Remote MCP
     endpoint (`https://healthvietnam.com/mcp`) for deterministic WHO-APAC
     anthropometric calculators and multilingual dietary guides.

## Output Format

Present a concise summary table first (BMR, TDEE, Target Calories, Protein/Fat/Carb
grams per day), followed by 3 sample culturally adaptable meal templates and key
safety notes.
